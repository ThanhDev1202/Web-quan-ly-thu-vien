
const { Author, sequelize } = require('../models');
const { createAuditLog } = require('./audit.service');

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
 * Find or create authors from a comma-separated list
 * of author names.
 *
 * Supports an existing transaction from book.service.js.
 * If no transaction is provided, creates its own transaction.
 */
async function findOrCreateAuthors(authorNames, userId, transaction = null) {
  if (
    !authorNames ||
    typeof authorNames !== 'string' ||
    !authorNames.trim()
  ) {
    return [];
  }

  const names = [
    ...new Set(
      authorNames
        .split(',')
        .map((name) => name.trim())
        .filter((name) => name.length > 0)
    ),
  ];

  try {
    const execute = async (tx) => {
      const authors = [];

      for (const name of names) {
        const [author, created] = await Author.findOrCreate({
          where: { name },
          defaults: { name },
          transaction: tx,
        });

        authors.push(author);

        // Only log when a new author is created
        if (created && userId != null) {
          await createAuditEntry(
            userId,
            'author_create',
            `Successfully created author "${author.name}". Author ID: ${author.id}`,
            tx
          );
        }
      }

      return authors;
    };

    // Reuse transaction from book.service.js if provided
    if (transaction) {
      return await execute(transaction);
    }

    // Otherwise, create an independent transaction
    return await sequelize.transaction(async (tx) => {
      return await execute(tx);
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Failure audit is written outside the transaction
    if (userId != null) {
      try {
        await createAuditEntry(
          userId,
          'author_find_or_create_failed',
          `Failed to find or create authors "${authorNames}". Reason: ${error.message}`
        );
      } catch (auditError) {
        console.error('Failed to save audit log:', auditError);
      }
    }

    throw error;
  }
}

/**
 * Create a new author
 */
async function createAuthor({ name, biography }, userId) {
  let author;

  try {
    author = await sequelize.transaction(async (transaction) => {
      if (!name || typeof name !== 'string' || !name.trim()) {
        const error = new Error('Tên tác giả là bắt buộc.');
        error.statusCode = 400;
        throw error;
      }

      // Create author
      const newAuthor = await Author.create({
        name: name.trim(),
        biography,
      }, { transaction });

      // Success audit: same transaction
      if (userId != null) {
        await createAuditEntry(
          userId,
          'author_create',
          `Successfully created author "${newAuthor.name}". Author ID: ${newAuthor.id}`,
          transaction
        );
      }

      return newAuthor;
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    if (userId != null) {
      try {
        await createAuditEntry(
          userId,
          'author_create_failed',
          `Failed to create author "${name || 'unknown'}". Reason: ${error.message}`
        );
      } catch (auditError) {
        console.error('Failed to save audit log:', auditError);
      }
    }

    throw error;
  }

  return author;
}

/**
 * Get all authors
 */
async function getAllAuthors() {
  return await Author.findAll({
    order: [['name', 'ASC']],
  });
}

module.exports = {
  findOrCreateAuthors,
  createAuthor,
  getAllAuthors,
};
