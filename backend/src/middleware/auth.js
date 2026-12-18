import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

function extractBearerToken(headerValue) {
  if (!headerValue || typeof headerValue !== 'string') {
    return null;
  }
  const [scheme, token] = headerValue.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }
  return token;
}

function findUserById(db, userId) {
  return db
    .prepare('SELECT id, username, email, role, created_at FROM users WHERE id = ?')
    .get(userId);
}

export function authenticate(db) {
  return (req, res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      return res.status(401).json({ error: 'Authentication token is required' });
    }

    try {
      const payload = jwt.verify(token, config.jwtSecret);
      const user = findUserById(db, payload.sub);
      if (!user) {
        return res.status(401).json({ error: 'Invalid authentication token' });
      }
      req.user = user;
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired authentication token' });
    }
  };
}

export function optionalAuthenticate(db) {
  return (req, _res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      req.user = null;
      return next();
    }

    try {
      const payload = jwt.verify(token, config.jwtSecret);
      req.user = findUserById(db, payload.sub) || null;
    } catch {
      req.user = null;
    }
    return next();
  };
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin privileges required' });
  }
  return next();
}
