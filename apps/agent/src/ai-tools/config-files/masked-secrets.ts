const SECRET_NAME = /key|token|secret|password|auth/i;
const MASK = '***';
const FLAG_WITH_VALUE = /^(--?[\w.-]+)=(.*)$/;

function isSecretFlag(arg: string | undefined): boolean {
  return !!arg && arg.startsWith('-') && SECRET_NAME.test(arg);
}

function maskArg(arg: string, previous: string | undefined): string {
  const flag = FLAG_WITH_VALUE.exec(arg);
  if (flag) return SECRET_NAME.test(flag[1]) ? `${flag[1]}=${MASK}` : arg;

  const isFlagValue =
    isSecretFlag(previous) && !previous?.includes('=') && !arg.startsWith('-');

  return isFlagValue ? MASK : arg;
}

function quoteIfSpaced(arg: string): string {
  return /\s/.test(arg) ? `"${arg}"` : arg;
}

export function maskedCommand(parts: string[]): string {
  return parts
    .map((arg, index) => quoteIfSpaced(maskArg(arg, parts[index - 1])))
    .join(' ');
}

export function maskedUrl(raw: string): string {
  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    return raw;
  }

  const secretParams = [...new Set(url.searchParams.keys())].filter((name) =>
    SECRET_NAME.test(name),
  );
  if (!url.username && !url.password && secretParams.length === 0) return raw;

  url.username = '';
  url.password = '';
  for (const name of secretParams) url.searchParams.set(name, MASK);

  return url.toString();
}
