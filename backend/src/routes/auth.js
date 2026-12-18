import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signUserToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn
  });
}

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    created_at: user.created_at
  };
}

export function createAuthRouter(db) {
  const router = Router();

  router.post('/register', async (req, res, next) => {
    try {
      const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
      const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body.password === 'string' ? req.body.password : '';

      if (!username || username.length < 3 || username.length > 50) {
        throw new AppError(400, 'Username must be between 3 and 50 characters');
      }
      if (!EMAIL_REGEX.test(email)) {
        throw new AppError(400, 'Valid email is required');
      }
      if (password.length < 6) {
        throw new AppError(400, 'Password must be at least 6 characters');
      }

      const existingUser = db
        .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
        .get(username, email);
      if (existingUser) {
        throw new AppError(409, 'Username or email already exists');
      }

      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
      const result = db
        .prepare(
          "INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, 'user')"
        )
        .run(username, email, passwordHash);

      const user = db
        .prepare('SELECT id, username, email, role, created_at FROM users WHERE id = ?')
        .get(result.lastInsertRowid);

      const token = signUserToken(user);
      return res.status(201).json({ token, user: sanitizeUser(user) });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const rawIdentifier = req.body.identifier ?? req.body.email ?? req.body.username ?? '';
      const identifier = typeof rawIdentifier === 'string' ? rawIdentifier.trim() : '';
      const password = typeof req.body.password === 'string' ? req.body.password : '';

      if (!identifier || !password) {
        throw new AppError(400, 'Credentials are required');
      }

      const user = db
        .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR username = ?')
        .get(identifier, identifier);

      if (!user) {
        throw new AppError(401, 'Invalid credentials');
      }

      const passwordMatches = await bcrypt.compare(password, user.password_hash);
      if (!passwordMatches) {
        throw new AppError(401, 'Invalid credentials');
      }

      const token = signUserToken(user);
      return res.json({ token, user: sanitizeUser(user) });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/me', authenticate(db), (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
