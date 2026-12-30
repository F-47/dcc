import { join } from 'node:path';
import { DATA_FOLDER } from '../common/data-folder.js';
import { IS_APP } from './app-mode.js';

const DEV_ORIGINS = 'http://localhost:4173,http://127.0.0.1:4173';

export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '', 10) || 4777,
  databaseUrl:
    process.env.DATABASE_URL || `file:${join(DATA_FOLDER, 'deveye.db')}`,
  corsOrigins: (process.env.CORS_ORIGINS ?? (IS_APP ? '' : DEV_ORIGINS))
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});
