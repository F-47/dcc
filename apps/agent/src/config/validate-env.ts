export default function validateEnv(
  env: Record<string, unknown>,
): Record<string, unknown> {
  const required = ['DATABASE_URL'] as const;

  const missing = required.filter((key) => !env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }

  return env;
}
