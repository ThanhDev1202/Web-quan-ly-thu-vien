
const { Category, sequelize } = require('../models');
const { createAuditLog } = require('./audit.service');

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
 * Create a new category
 */
async function createCategory({ name, description }, userId) {
  let category;

  try {
    category = await sequelize.transaction(async (transaction) => {

      // Validate category name
      if (
        !name ||
        typeof name !== 'string' ||
        !name.trim()
      ) {
        throw createError('Tên thể loại là bắt buộc.', 400);
      }

      // Create category
      const newCategory = await Category.create({
        name: name.trim(),
        description,
      }, { transaction });

      // Success audit: same transaction
      await createAuditEntry(
        userId,
        'category_create',
        `Successfully created category "${newCategory.name}". Category ID: ${newCategory.id}`,
        transaction
      );

      return newCategory;
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        userId,
        'category_create_failed',
        `Failed to create category "${name || 'unknown'}". Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    throw error;
  }

  return category;
}

/**
 * Get all categories
 */
async function getAllCategories() {
  return await Category.findAll({
    order: [['name', 'ASC']],
  });
}

module.exports = {
  createCategory,
  getAllCategories,
};
