const MAX_LENGTH = 200_000;
const COMMENTS_AND_STRINGS =
  /\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'/g;

// Browsers skip what they can't read without a word, so this names the mistakes that spoil the whole file.
// Files from the internet are refused here to say why; the page's security policy is what blocks them.
export function findCssMistake(css: string): string | null {
  if (css.length > MAX_LENGTH) return `Keep it under ${MAX_LENGTH} characters`;
  if (/@import/i.test(css)) return "@import isn't allowed. Put the styles here";
  if (/url\(\s*["']?(?!data:|#|["'\s])/i.test(css)) {
    return 'url() can only hold a data: address, so DevEye never loads files from the internet';
  }

  const code = css.replace(COMMENTS_AND_STRINGS, (text) =>
    text.replace(/[^\n]/g, ' '),
  );
  if (code.includes('/*')) return 'A comment is never closed';

  const open: number[] = [];
  for (const { 0: brace, index } of code.matchAll(/[{}]/g)) {
    if (brace === '{') open.push(index);
    else if (open.pop() === undefined) {
      return `Line ${lineAt(code, index)}: this } closes nothing`;
    }
  }

  const unclosed = open.at(-1);
  return unclosed === undefined
    ? null
    : `Line ${lineAt(code, unclosed)}: this { is never closed`;
}

function lineAt(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}
