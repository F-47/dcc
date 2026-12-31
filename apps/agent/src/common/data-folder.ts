import { homedir } from 'node:os';
import { join } from 'node:path';

export const DATA_FOLDER =
  process.env.DEVEYE_DATA_FOLDER || join(homedir(), '.deveye');
