import bcrypt from 'bcrypt';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { assertJwtConfigured, signAccessToken } from '../utils/jwt.js';

const BCRYPT_SALT_ROUNDS = 12;
// Pre-computed dummy hash used when email is not found to reduce timing discrepancies.
const DUMMY_PASSWORD_HASH =
  '$2b$12$CwTycUXWue0Thq9StjUM0uJ8uV5N4E8gJ9e6T4n0bZ6mW9m8k6n5q';

/**
 * Registers a new user with a securely hashed password and fixed 'member' role.
 */
export async function registerUser({ name, email, password }) {
  assertJwtConfigured();
  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'member',
    lastLoginAt: new Date(),
  });

  const token = signAccessToken(user);

  return {
    user: user.toJSON(),
    token,
  };
}

/**
 * Verifies user credentials and issues a signed JWT access token.
 */
export async function loginUser({ email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  const hashToCompare = user ? user.passwordHash : DUMMY_PASSWORD_HASH;
  const isPasswordValid = await bcrypt.compare(password, hashToCompare);

  if (!user || !isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('User account is inactive.', 403);
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAccessToken(user);

  return {
    user: user.toJSON(),
    token,
  };
}
