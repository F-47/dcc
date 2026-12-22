export const ENV_EXAMPLE_NAMES = [
  '.env.example',
  '.env.sample',
  '.env.template',
  '.env.dist',
];

export function isEnvFileName(name: string) {
  return /^\.env(\.[\w.-]+)?$/.test(name) && !ENV_EXAMPLE_NAMES.includes(name);
}
