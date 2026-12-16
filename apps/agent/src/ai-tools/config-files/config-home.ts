import { homedir } from 'node:os';
import { join } from 'node:path';

export function configHome(): string {
  return process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
}
