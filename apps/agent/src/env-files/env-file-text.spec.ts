import { isEnvFileName } from './env-file-text.js';

describe('isEnvFileName', () => {
  it.each(['.env', '.env.local', '.env.development.local'])(
    'accepts %s',
    (name) => expect(isEnvFileName(name)).toBe(true),
  );

  it.each(['.env.example', '.env.sample', 'env', '.envrc', 'package.json'])(
    'rejects %s',
    (name) => expect(isEnvFileName(name)).toBe(false),
  );
});
