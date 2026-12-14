
const { BookPreview, sequelize } = require('../models');
const { createAuditLog } = require('./audit.service');
const { normalizeMediaUrl } = require('./upload.service');

/**
 * Helper: Create error with HTTP status code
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

/**
 * Get active previews for a book
 */
async function getPreviewsByBookId(bookId) {
  return await BookPreview.findAll({
    where: {
      bookId,
      status: 'active',
    },
    order: [['created_at', 'DESC']],
  });
}

/**
 * Add book preview document
 */
async function createPreview(
  { bookId, fileUrl, fileType, status },
  userId
) {
  let preview;

  try {
    preview = await sequelize.transaction(async (transaction) => {

      // Validate input
      if (
        !bookId ||
        typeof fileUrl !== 'string' ||
        !fileUrl.trim()
      ) {
        throw createError(
          'bookId và fileUrl là bắt buộc',
          400
        );
      }

      // Create preview document
      const normalizedUrl = normalizeMediaUrl(fileUrl);
      const newPreview = await BookPreview.create({
        bookId,
        fileUrl: normalizedUrl,
        fileType: fileType ||
          (normalizedUrl.toLowerCase().endsWith('.epub') ? 'epub' : 'pdf'),
        status: status || 'active',
      }, { transaction });

      // Success audit: same transaction
      await createAuditEntry(
        userId,
        'preview_create',
        `Successfully created preview ID ${newPreview.id} for book ID ${bookId}. File type: ${newPreview.fileType}`,
        transaction
      );

      return newPreview;
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        userId,
        'preview_create_failed',
        `Failed to create preview for book ID ${bookId}. File: ${fileUrl || 'unknown'}. Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    throw error;
  }

  return preview;
}

/**
 * Delete book preview
 */
async function deletePreview(id, userId) {
  try {
    await sequelize.transaction(async (transaction) => {

      // Find and lock preview
      const preview = await BookPreview.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!preview) {
        throw createError(
          'Không tìm thấy tài liệu xem trước',
          404
        );
      }

      const bookId = preview.bookId;
      const fileType = preview.fileType;

      // Delete preview
      await preview.destroy({ transaction });

      // Success audit: same transaction
      await createAuditEntry(
        userId,
        'preview_delete',
        `Successfully deleted preview ID ${id} for book ID ${bookId}. File type: ${fileType}`,
        transaction
      );
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        userId,
        'preview_delete_failed',
        `Failed to delete preview ID ${id}. Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    throw error;
  }

  return {
    message: 'Đã xóa tài liệu xem trước thành công',
  };
}

module.exports = {
  getPreviewsByBookId,
  createPreview,
  deletePreview,
};
