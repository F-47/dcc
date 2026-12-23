export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '', 10) || 4777,
  databaseUrl: process.env.DATABASE_URL,
  corsOrigins: (
    process.env.CORS_ORIGINS ?? 'http://localhost:4173,http://127.0.0.1:4173'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});
