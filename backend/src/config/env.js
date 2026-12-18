import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(currentDir, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

export const config = {
  port: Number(process.env.PORT) || 3000,
  dbPath: process.env.DB_PATH
    ? path.resolve(backendRoot, process.env.DB_PATH)
    : path.join(backendRoot, 'data', 'zapread.db'),
  tursoDatabaseUrl: process.env.TURSO_DATABASE_URL?.trim() || '',
  tursoAuthToken: process.env.TURSO_AUTH_TOKEN?.trim() || '',
  jwtSecret: process.env.JWT_SECRET || 'zapread-fallback-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d'
};
