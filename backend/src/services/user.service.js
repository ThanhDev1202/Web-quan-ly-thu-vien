
const { User, sequelize } = require('../models');
const { Op } = require('sequelize');
const { createAuditLog } = require('./audit.service');

// Allowed roles and statuses
const ALLOWED_ROLES = ['admin', 'librarian', 'reader'];

const ALLOWED_CREATE_ROLES = ['admin', 'librarian', 'reader'];

const ALLOWED_STATUSES = ['active', 'locked'];

/**
 * Helper: Create an error with HTTP status code
 */
function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Helper: Validate user ID
 */
function validateUserId(id) {
  const userId = Number(id);

  if (!Number.isInteger(userId) || userId <= 0) {
    throw createError('ID người dùng không hợp lệ.', 400);
  }

  return userId;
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
 * Get all users with optional filters (role, status)
 *
 * Admin only - enforce permission in route middleware.
 */
async function getAllUsers({ role, status } = {}) {
  const where = {};

  if (role) {
    if (!ALLOWED_ROLES.includes(role)) {
      throw createError('Role không hợp lệ.', 400);
    }

    where.role = role;
  }

  if (status) {
    if (!ALLOWED_STATUSES.includes(status)) {
      throw createError('Status không hợp lệ.', 400);
    }

    where.status = status;
  }

  return await User.findAll({
    where,
    attributes: { exclude: ['passwordHash'] },
    order: [['created_at', 'DESC']],
  });
}

/**
 * Get a single user by ID with permission check
 *
 * Admin: can view any user.
 * Other users: can only view their own account.
 */
async function getUserById(id, currentUser) {
  const userId = validateUserId(id);

  if (
    currentUser.role !== 'admin' &&
    userId !== Number(currentUser.id)
  ) {
    throw createError('Forbidden', 403);
  }

  const user = await User.findByPk(userId, {
    attributes: { exclude: ['passwordHash'] },
  });

  if (!user) {
    throw createError('Không tìm thấy người dùng.', 404);
  }

  return user;
}

/**
 * Create a librarian, admin or reader account
 *
 * Admin only - enforce permission in route middleware.
 *
 * currentUserId: ID of the admin who creates the account.
 */
async function createUser({
  username,
  email,
  password,
  fullName,
  phone,
  role,
}, currentUserId) {
  let createdUser;

  try {
    createdUser = await sequelize.transaction(async (transaction) => {

      // Validate role
      if (!ALLOWED_CREATE_ROLES.includes(role)) {
        throw createError(
          'Role không hợp lệ. Chỉ chấp nhận admin, librarian hoặc reader.',
          400
        );
      }

      const normalizedUsername =
        typeof username === 'string' ? username.trim() : '';

      const normalizedEmail =
        typeof email === 'string' ? email.trim().toLowerCase() : '';

      const normalizedFullName =
        typeof fullName === 'string' ? fullName.trim() : '';

      if (
        !normalizedUsername ||
        !normalizedEmail ||
        typeof password !== 'string' ||
        !password ||
        !normalizedFullName
      ) {
        throw createError(
          'Vui lòng điền đầy đủ: username, email, mật khẩu và họ tên.',
          400
        );
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw createError('Email không hợp lệ.', 400);
      }

      // Check duplicate username
      const existingUsername = await User.findOne({
        where: { username: normalizedUsername },
        transaction,
      });

      if (existingUsername) {
        throw createError('Tên đăng nhập đã tồn tại.', 409);
      }

      // Check duplicate email
      const existingEmail = await User.findOne({
        where: { email: normalizedEmail },
        transaction,
      });

      if (existingEmail) {
        throw createError('Email đã được sử dụng.', 409);
      }

      // Create user
      const user = await User.create({
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash: password,
        fullName: normalizedFullName,
        phone,
        role,
        status: 'active',
      }, { transaction });

      const result = {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        status: user.status,
      };

      // Success audit: same transaction
      await createAuditEntry(
        currentUserId,
        'user_create',
        `Successfully created user "${user.username}". User ID: ${user.id}. Role: ${user.role}`,
        transaction
      );

      return result;
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        currentUserId,
        'user_create_failed',
        `Failed to create user account. Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    // Database unique constraint handling
    if (error.name === 'SequelizeUniqueConstraintError') {
      throw createError(
        'Username hoặc email đã được sử dụng.',
        409
      );
    }

    throw error;
  }

  return createdUser;
}

/**
 * Toggle status of a user (active <-> locked)
 *
 * Cannot lock or unlock the currently logged-in account.
 */
async function toggleUserStatus(id, currentUserId) {
  let result;

  try {
    const userId = validateUserId(id);

    if (userId === Number(currentUserId)) {
      throw createError(
        'Không thể thay đổi trạng thái tài khoản của chính mình.',
        400
      );
    }

    result = await sequelize.transaction(async (transaction) => {

      const user = await User.findByPk(userId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!user) {
        throw createError('Không tìm thấy người dùng.', 404);
      }

      if (!ALLOWED_STATUSES.includes(user.status)) {
        throw createError(
          'Trạng thái tài khoản hiện tại không hợp lệ.',
          409
        );
      }

      const newStatus =
        user.status === 'active' ? 'locked' : 'active';

      await user.update(
        { status: newStatus },
        { transaction }
      );

      const response = {
        message: `Tài khoản "${user.username}" đã được ${
          newStatus === 'locked' ? 'khóa' : 'mở khóa'
        } thành công.`,
        status: newStatus,
      };

      // Success audit: same transaction
      await createAuditEntry(
        currentUserId,
        'user_status_changed',
        `Successfully changed status of user ID ${id} to "${newStatus}"`,
        transaction
      );

      return response;
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        currentUserId,
        'user_status_change_failed',
        `Failed to change status of user ID ${id}. Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    throw error;
  }

  return result;
}

/**
 * Update user information
 *
 * Allowed fields:
 * - username
 * - email
 * - fullName
 * - phone
 * - role (Admin only)
 * - status (Admin only)
 *
 * Users can only update their own profile.
 * Admin can update other users.
 */
async function updateUser(id, updateData, currentUser) {
  let result;

  try {
    const userId = validateUserId(id);

    const isAdmin = currentUser.role === 'admin';
    const isOwnAccount = userId === Number(currentUser.id);

    if (!isAdmin && !isOwnAccount) {
      throw createError('Forbidden', 403);
    }

    result = await sequelize.transaction(async (transaction) => {

      // Find and lock user before updating
      const user = await User.findByPk(userId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!user) {
        throw createError('Không tìm thấy người dùng.', 404);
      }

      // Only accept explicitly allowed fields
      const allowedFields = [
        'username',
        'email',
        'fullName',
        'phone',
      ];

      const data = {};

      for (const field of allowedFields) {
        if (updateData[field] !== undefined) {
          data[field] = updateData[field];
        }
      }

      // Only Admin can update role and status
      if (isAdmin) {
        if (updateData.role !== undefined) {
          if (!ALLOWED_ROLES.includes(updateData.role)) {
            throw createError('Role không hợp lệ.', 400);
          }

          data.role = updateData.role;
        }

        if (updateData.status !== undefined) {
          if (!ALLOWED_STATUSES.includes(updateData.status)) {
            throw createError('Status không hợp lệ.', 400);
          }

          data.status = updateData.status;
        }

      } else if (
        updateData.role !== undefined ||
        updateData.status !== undefined
      ) {
        throw createError(
          'Bạn không có quyền thay đổi role hoặc status.',
          403
        );
      }

      // Prevent an Admin from changing their own role/status
      if (
        isOwnAccount &&
        (data.role !== undefined || data.status !== undefined)
      ) {
        throw createError(
          'Không thể thay đổi role hoặc status của chính mình.',
          400
        );
      }

      if (Object.keys(data).length === 0) {
        throw createError(
          'Không có thông tin hợp lệ để cập nhật.',
          400
        );
      }

      // Normalize and validate fields
      if (data.username !== undefined) {
        if (
          typeof data.username !== 'string' ||
          !data.username.trim()
        ) {
          throw createError('Username không hợp lệ.', 400);
        }

        data.username = data.username.trim();

        const existingUsername = await User.findOne({
          where: {
            username: data.username,
            id: { [Op.ne]: userId },
          },
          transaction,
        });

        if (existingUsername) {
          throw createError('Tên đăng nhập đã tồn tại.', 409);
        }
      }

      if (data.email !== undefined) {
        if (typeof data.email !== 'string') {
          throw createError('Email không hợp lệ.', 400);
        }

        data.email = data.email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
          throw createError('Email không hợp lệ.', 400);
        }

        const existingEmail = await User.findOne({
          where: {
            email: data.email,
            id: { [Op.ne]: userId },
          },
          transaction,
        });

        if (existingEmail) {
          throw createError('Email đã được sử dụng.', 409);
        }
      }

      if (data.fullName !== undefined) {
        if (
          typeof data.fullName !== 'string' ||
          !data.fullName.trim()
        ) {
          throw createError('Họ tên không hợp lệ.', 400);
        }

        data.fullName = data.fullName.trim();
      }

      // Save fields for audit description
      const updatedFields = Object.keys(data);

      // Update user
      await user.update(data, { transaction });

      // Success audit: same transaction
      await createAuditEntry(
        currentUser.id,
        'user_update',
        `Successfully updated user ID ${id}. Updated fields: ${updatedFields.join(', ')}`,
        transaction
      );

      return {
        message: 'Cập nhật thông tin thành công.',
      };
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        currentUser?.id,
        'user_update_failed',
        `Failed to update user ID ${id}. Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    if (error.name === 'SequelizeUniqueConstraintError') {
      throw createError(
        'Username hoặc email đã được sử dụng.',
        409
      );
    }

    throw error;
  }

  return result;
}

/**
 * Delete user (Admin only)
 *
 * Cannot delete the currently logged-in account.
 */
async function deleteUser(id, currentUserId) {
  try {
    const userId = validateUserId(id);

    if (userId === Number(currentUserId)) {
      throw createError(
        'Không thể xóa tài khoản của chính mình.',
        400
      );
    }

    await sequelize.transaction(async (transaction) => {

      // Find and lock user before deleting
      const user = await User.findByPk(userId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!user) {
        throw createError('Không tìm thấy người dùng.', 404);
      }

      const username = user.username;

      // Delete user
      await user.destroy({ transaction });

      // Success audit: same transaction
      // Use currentUserId because the deleted user's account
      // must not be used as the audit actor.
      await createAuditEntry(
        currentUserId,
        'user_delete',
        `Successfully deleted user "${username}". User ID: ${userId}`,
        transaction
      );
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        currentUserId,
        'user_delete_failed',
        `Failed to delete user ID ${id}. Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    throw error;
  }

  return {
    message: 'Đã xóa tài khoản thành công.',
  };
}

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  toggleUserStatus,
  updateUser,
  deleteUser,
};
