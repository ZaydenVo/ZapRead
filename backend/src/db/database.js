import { createClient } from '@libsql/client';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config/env.js';
import { initializeSchema } from './schema.js';

function ensureParentDir(filePath) {
  if (filePath && filePath !== ':memory:') {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }
}

export function resolveClientConfig(target, envConfig = config) {
  if (target && typeof target === 'object') {
    return { ...target };
  }

  if (target === ':memory:') {
    return { url: ':memory:' };
  }

  if (typeof target === 'string' && target.trim()) {
    const trimmed = target.trim();
    if (/^(libsql|https?|wss?):\/\//i.test(trimmed)) {
      return {
        url: trimmed,
        ...(envConfig.tursoAuthToken ? { authToken: envConfig.tursoAuthToken } : {})
      };
    }

    if (trimmed.startsWith('file:')) {
      ensureParentDir(trimmed.slice('file:'.length));
      return { url: trimmed };
    }

    ensureParentDir(trimmed);
    return { url: `file:${trimmed}` };
  }

  if (envConfig.tursoDatabaseUrl) {
    return {
      url: envConfig.tursoDatabaseUrl,
      ...(envConfig.tursoAuthToken ? { authToken: envConfig.tursoAuthToken } : {})
    };
  }

  ensureParentDir(envConfig.dbPath);
  return { url: `file:${envConfig.dbPath}` };
}

export async function createDatabase(target) {
  const clientConfig = resolveClientConfig(target);
  const db = createClient(clientConfig);

  if (clientConfig.url.startsWith('file:') && clientConfig.url !== 'file::memory:') {
    await db.execute('PRAGMA journal_mode = WAL');
  }
  await db.execute('PRAGMA foreign_keys = ON');
  await initializeSchema(db);
  return db;
}
