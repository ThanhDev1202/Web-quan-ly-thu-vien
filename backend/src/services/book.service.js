
const {
  Book,
  Author,
  Category,
  BookCopy,
  BookPreview,
  sequelize,
} = require('../models');

const { findOrCreateAuthors } = require('./author.service');
const { createAuditLog } = require('./audit.service');
const { normalizeMediaUrl } = require('./upload.service');

/**
 * Helper: Create an error with HTTP status code
 */
function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Helper: Create audit entry
 * Supports transaction when provided.
 */
function createAuditEntry(userId, action, description, transaction) {
  return createAuditLog({
    userId,
    action,
    description,
    transaction,
  });
}

const bookIncludes = [
  { model: Category, as: 'Category' },
  { model: Author, through: { attributes: [] } },
  { model: BookCopy },
  { model: BookPreview },
];

/**
 * Create a new book with optional authors and preview document
 */
async function createBook({
  title,
  isbn,
  publisher,
  publicationYear,
  description,
  coverImage,
  categoryId,
  authorNames,
  previewFileUrl,
  previewFileType,
}, userId) {
  let book;

  try {
    if (
      !title ||
      typeof title !== 'string' ||
      !title.trim()
    ) {
      throw createError('Tựa sách là bắt buộc.', 400);
    }

    book = await sequelize.transaction(async (transaction) => {

      // Create book
      const normalizedCoverImage = normalizeMediaUrl(coverImage);
      const normalizedPreviewFileUrl = normalizeMediaUrl(previewFileUrl);

      const newBook = await Book.create({
        title: title.trim(),
        isbn,
        publisher,
        publicationYear,
        description,
        coverImage: normalizedCoverImage,
        categoryId,
      }, { transaction });

      // Attach authors if provided
      if (authorNames) {
        const authors = await findOrCreateAuthors(
          authorNames,
          userId,
          transaction
        );

        if (authors.length > 0) {
          await newBook.addAuthors(authors, { transaction });
        }
      }

      // Attach preview document if provided
      if (normalizedPreviewFileUrl) {
        await BookPreview.create({
          bookId: newBook.id,
          fileUrl: normalizedPreviewFileUrl,
          fileType: previewFileType ||
            (normalizedPreviewFileUrl.endsWith('.epub') ? 'epub' : 'pdf'),
          status: 'active',
        }, { transaction });
      }

      // Get complete book information
      const completeBook = await Book.findByPk(newBook.id, {
        include: bookIncludes,
        transaction,
      });

      // Success audit: same transaction
      await createAuditEntry(
        userId,
        'book_create',
        `Successfully created book "${completeBook.title}". Book ID: ${completeBook.id}`,
        transaction
      );

      return completeBook;
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        userId,
        'book_create_failed',
        `Failed to create book "${title}". Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    throw error;
  }

  return book;
}

/**
 * Get all books with category, authors, copies, and previews
 */
async function getAllBooks() {
  return await Book.findAll({
    include: bookIncludes,
    order: [['id', 'DESC']],
  });
}

/**
 * Get a single book by id
 */
async function getBookById(id) {
  const book = await Book.findByPk(id, {
    include: bookIncludes,
  });

  if (!book) {
    throw createError('Không tìm thấy sách', 404);
  }

  return book;
}

/**
 * Update an existing book
 */
async function updateBook(id, {
  title,
  isbn,
  publisher,
  publicationYear,
  description,
  coverImage,
  categoryId,
  authorNames,
  previewFileUrl,
  previewFileType,
}, userId) {
  let book;

  try {
    book = await sequelize.transaction(async (transaction) => {

      // Find and lock existing book
      const existingBook = await Book.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!existingBook) {
        throw createError('Không tìm thấy sách', 404);
      }

      // Update book information
      const normalizedCoverImage = coverImage !== undefined
        ? normalizeMediaUrl(coverImage)
        : existingBook.coverImage;
      const normalizedPreviewFileUrl = normalizeMediaUrl(previewFileUrl);

      await existingBook.update({
        title,
        isbn,
        publisher,
        publicationYear,
        description,
        coverImage: normalizedCoverImage,
        categoryId,
      }, { transaction });

      // Update authors if provided
      if (authorNames !== undefined) {
        const authors = await findOrCreateAuthors(
          authorNames,
          userId,
          transaction
        );

        await existingBook.setAuthors(authors, { transaction });
      }

      // Attach new preview document if provided
      if (normalizedPreviewFileUrl) {
        await BookPreview.create({
          bookId: existingBook.id,
          fileUrl: normalizedPreviewFileUrl,
          fileType: previewFileType ||
            (normalizedPreviewFileUrl.endsWith('.epub') ? 'epub' : 'pdf'),
          status: 'active',
        }, { transaction });
      }

      // Get updated book information
      const updatedBook = await Book.findByPk(id, {
        include: bookIncludes,
        transaction,
      });

      // Success audit: same transaction
      await createAuditEntry(
        userId,
        'book_update',
        `Successfully updated book "${updatedBook.title}". Book ID: ${id}`,
        transaction
      );

      return updatedBook;
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        userId,
        'book_update_failed',
        `Failed to update book ID ${id}. Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    throw error;
  }

  return book;
}

/**
 * Delete a book
 */
async function deleteBook(id, userId) {
  try {
    await sequelize.transaction(async (transaction) => {

      // Find and lock existing book
      const book = await Book.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!book) {
        throw createError('Không tìm thấy sách', 404);
      }

      const bookTitle = book.title;

      // Delete book
      await book.destroy({ transaction });

      // Success audit: same transaction
      await createAuditEntry(
        userId,
        'book_delete',
        `Successfully deleted book "${bookTitle}". Book ID: ${id}`,
        transaction
      );
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        userId,
        'book_delete_failed',
        `Failed to delete book ID ${id}. Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    throw error;
  }

  return {
    message: 'Đã xóa sách thành công',
  };
}

module.exports = {
  createBook,
  getAllBooks,
  getBookById,
  updateBook,
  deleteBook,
};
