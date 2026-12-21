import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(backendRoot, '.env') });

const isVercel = !!process.env.VERCEL;

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbMode: process.env.DB_MODE || (isVercel ? 'postgres' : 'auto'), // sqlite | postgres | auto
  databaseUrl: process.env.DATABASE_URL || '',
  sqlitePath: process.env.SQLITE_PATH
    ? path.resolve(backendRoot, process.env.SQLITE_PATH)
    : (isVercel ? '/tmp/nagarsetu.sqlite' : path.join(backendRoot, 'data', 'nagarsetu.sqlite')),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 4000}`).replace(/\/$/, ''),
  uploadDir: isVercel ? '/tmp/uploads' : path.join(backendRoot, 'uploads'),
  isProd: process.env.NODE_ENV === 'production',
  isVercel,
};
