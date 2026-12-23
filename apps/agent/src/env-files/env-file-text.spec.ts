import { parse } from 'dotenv';
import { isEnvFileName, setEnvValue } from './env-file-text.js';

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

describe('setEnvValue', () => {
  it('replaces the value and keeps every other line as it was', () => {
    const text = '# Database\r\nexport DB_URL = old\r\nPORT=3000\r\n';

    expect(setEnvValue(text, 'DB_URL', 'new')).toBe(
      '# Database\r\nexport DB_URL = new\r\nPORT=3000\r\n',
    );
  });

  it('adds a missing key at the end of the file', () => {
    expect(setEnvValue('PORT=3000', 'HOST', 'localhost')).toBe(
      'PORT=3000\nHOST=localhost\n',
    );
    expect(setEnvValue('', 'HOST', 'localhost')).toBe('HOST=localhost\n');
  });

  it('changes the last copy of a key, the one dotenv uses', () => {
    expect(setEnvValue('A=1\nA=2\n', 'A', '3')).toBe('A=1\nA=3\n');
  });

  it.each([
    'has spaces',
    'with # hash',
    `it's quoted`,
    'say "hi"',
    'two\nlines',
    '',
  ])('writes %j so that dotenv reads it back unchanged', (value) => {
    expect(parse(setEnvValue('', 'KEY', value)).KEY).toBe(value);
  });

  it('replaces a value that spans several lines', () => {
    expect(
      setEnvValue('KEY="first\nsecond" # note\nPORT=1\n', 'KEY', 'x'),
    ).toBe('KEY=x # note\nPORT=1\n');
  });

  it.each([
    ['KEY=1 # note', 'KEY=new # note'],
    ["KEY='a # b' # note", 'KEY=new # note'],
    ["KEY='a # b'", 'KEY=new'],
    ['KEY= # note', 'KEY= new # note'],
    ['KEY=pass#word', 'KEY=new'],
  ])('keeps only a real comment when it edits %s', (text, expected) => {
    expect(setEnvValue(text, 'KEY', 'new')).toBe(expected);
  });
});
