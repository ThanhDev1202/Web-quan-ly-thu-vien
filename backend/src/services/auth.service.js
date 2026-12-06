
const { User, sequelize } = require('../models');
const { createAuditLog } = require('./audit.service');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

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

// Check email format
function isValidEmail(email) {
  if (typeof email !== 'string') return false;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Check password format
function isValidPassword(password) {
  if (typeof password !== 'string') return false;

  // At least 8 characters:
  // one uppercase, one lowercase, one digit, one special character
  const passwordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

  return passwordRegex.test(password);
}

/**
 * REGISTER
 *
 * Create reader account.
 * User creation and success audit share one transaction.
 */
async function register({
  username,
  email,
  password,
  fullName,
  phone,
  role,
  status,
}) {
  let registeredUser;

  try {
    registeredUser = await sequelize.transaction(async (transaction) => {

      // Normalize input
      const normalizedUsername =
        typeof username === 'string' ? username.trim() : '';

      const normalizedEmail =
        typeof email === 'string' ? email.trim().toLowerCase() : '';

      const normalizedFullName =
        typeof fullName === 'string' ? fullName.trim() : '';

      // Validate required fields
      if (
        !normalizedUsername ||
        !normalizedEmail ||
        !normalizedFullName ||
        typeof password !== 'string' ||
        !password
      ) {
        throw createError(
          'Username, email, password and full name are required',
          400
        );
      }

      // Validate email
      if (!isValidEmail(normalizedEmail)) {
        throw createError('Invalid email format', 400);
      }

      // Validate password
      if (!isValidPassword(password)) {
        throw createError(
          'Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one digit, and one special character',
          400
        );
      }

      // Check duplicate username
      const existingUsername = await User.findOne({
        where: {
          username: normalizedUsername,
        },
        transaction,
      });

      if (existingUsername) {
        throw createError('Username already exists', 409);
      }

      // Check duplicate email
      const existingEmail = await User.findOne({
        where: {
          email: normalizedEmail,
        },
        transaction,
      });

      if (existingEmail) {
        throw createError('Email already exists', 409);
      }

      // Create account
      // Public registration always creates a reader account.
      // Do not trust role or status sent by the client.
      const user = await User.create({
        username: normalizedUsername,
        email: normalizedEmail,
        passwordHash: password,
        fullName: normalizedFullName,
        phone,
        role: 'reader',
        status: 'active',
      }, { transaction });

      // Success audit: same transaction
      await createAuditEntry(
        user.id,
        'user_register',
        `Successfully registered account "${user.username}". User ID: ${user.id}`,
        transaction
      );

      return {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        status: user.status,
      };
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // There may not be a valid user ID yet, so use null.
    try {
      await createAuditEntry(
        null,
        'user_register_failed',
        `Failed to register account. Reason: ${error.message}`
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

  return registeredUser;
}

/**
 * LOGIN
 *
 * Read-only database operation.
 * No transaction is necessary.
 */
async function login({ username, password }) {

  // Validate username
  if (!username || typeof username !== 'string' || !username.trim()) {
    throw createError('Username is required', 400);
  }

  // Validate password
  if (
    !password ||
    typeof password !== 'string' ||
    !password.length
  ) {
    throw createError('Password is required', 400);
  }

  // Check JWT_SECRET
  if (!process.env.JWT_SECRET) {
    throw createError('JWT_SECRET is not configured', 500);
  }

  // Find user by normalized username
  const normalizedUsername = username.trim();

  const user = await User.findOne({
    where: {
      username: normalizedUsername,
    },
  });

  if (!user) {
    throw createError('Invalid username or password', 401);
  }

  // Compare password with database hash
  const isMatch = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isMatch) {
    throw createError('Invalid username or password', 401);
  }

  // Check account status
  if (user.status !== 'active') {
    throw createError('Account is locked', 403);
  }

  // Generate JWT
  const token = jwt.sign(
    {
      id: user.id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: '8h',
    }
  );

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
    },
  };
}

/**
 * LOGOUT
 *
 * JWT is stateless.
 * Client must remove its stored token.
 */
async function logout() {
  return {
    message: 'Logout successful',
  };
}

/**
 * CHANGE PASSWORD
 *
 * Password update and success audit share one transaction.
 */
async function changePassword(userID, oldPassword, newPassword) {
  let result;

  try {
    result = await sequelize.transaction(async (transaction) => {

      // Find and lock user before changing password
      const user = await User.findByPk(userID, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!user) {
        throw createError('User not found', 404);
      }

      // Validate old password input
      if (
        !oldPassword ||
        typeof oldPassword !== 'string'
      ) {
        throw createError('Current password is required', 400);
      }

      // Compare old password with database hash
      const isMatch = await bcrypt.compare(
        oldPassword,
        user.passwordHash
      );

      if (!isMatch) {
        throw createError(
          'Current password is invalid',
          400
        );
      }

      // Validate new password
      if (!isValidPassword(newPassword)) {
        throw createError(
          'New password is invalid',
          400
        );
      }

      // Prevent setting the same password
      if (oldPassword === newPassword) {
        throw createError(
          'New password must be different from current password',
          400
        );
      }

      // Update password
      user.passwordHash = newPassword;

      await user.save({ transaction });

      // Success audit: same transaction
      await createAuditEntry(
        user.id,
        'password_change',
        `Successfully changed password for user ID ${user.id}`,
        transaction
      );

      return {
        message: 'Password changed successfully',
      };
    });

  } catch (error) {

    // Transaction failed -> ROLLBACK
    // Write failure audit outside transaction
    try {
      await createAuditEntry(
        userID,
        'password_change_failed',
        `Failed to change password for user ID ${userID}. Reason: ${error.message}`
      );
    } catch (auditError) {
      console.error('Failed to save audit log:', auditError);
    }

    throw error;
  }

  return result;
}

module.exports = {
  isValidEmail,
  isValidPassword,
  register,
  login,
  logout,
  changePassword,
  ChangePassword: changePassword,
};
