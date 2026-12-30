import type { TDockerPort } from '@deveye/shared';

type TEnvironment = Record<string, string | null | undefined>;

type TDatabase = {
  scheme: string;
  port: number;
  credentials: (env: TEnvironment) => {
    user?: string | null;
    password?: string | null;
    database?: string | null;
  };
};

const DATABASES: Record<string, TDatabase> = {
  postgres: {
    scheme: 'postgresql',
    port: 5432,
    credentials: (env) => {
      const user = env.POSTGRES_USER || 'postgres';

      return {
        user,
        password: env.POSTGRES_PASSWORD,
        database: env.POSTGRES_DB || user,
      };
    },
  },
  mysql: {
    scheme: 'mysql',
    port: 3306,
    credentials: (env) =>
      env.MYSQL_USER
        ? {
            user: env.MYSQL_USER,
            password: env.MYSQL_PASSWORD,
            database: env.MYSQL_DATABASE,
          }
        : {
            user: 'root',
            password: env.MYSQL_ROOT_PASSWORD,
            database: env.MYSQL_DATABASE,
          },
  },
  mariadb: {
    scheme: 'mysql',
    port: 3306,
    credentials: (env) =>
      env.MARIADB_USER
        ? {
            user: env.MARIADB_USER,
            password: env.MARIADB_PASSWORD,
            database: env.MARIADB_DATABASE,
          }
        : {
            user: 'root',
            password: env.MARIADB_ROOT_PASSWORD,
            database: env.MARIADB_DATABASE,
          },
  },
  mongo: {
    scheme: 'mongodb',
    port: 27017,
    credentials: (env) => ({
      user: env.MONGO_INITDB_ROOT_USERNAME,
      password: env.MONGO_INITDB_ROOT_PASSWORD,
    }),
  },
  redis: {
    scheme: 'redis',
    port: 6379,
    credentials: () => ({}),
  },
};

const IMAGE_ALIASES: Record<string, string> = {
  'postgis/postgis': 'postgres',
  'bitnami/postgresql': 'postgres',
  'bitnami/redis': 'redis',
  'redis/redis-stack': 'redis',
  'redis/redis-stack-server': 'redis',
  'bitnami/mongodb': 'mongo',
};

export function databaseUrl(
  image: string | null,
  environment: TEnvironment,
  ports: TDockerPort[],
): string | null {
  const database = image ? DATABASES[imageName(image)] : undefined;
  const published = ports.find(
    (port) => port.target === database?.port && port.published,
  )?.published;

  if (!database || !published) return null;

  const { user, password, database: name } = database.credentials(environment);
  const login = user
    ? `${encodeURIComponent(user)}${password ? `:${encodeURIComponent(password)}` : ''}@`
    : '';

  return `${database.scheme}://${login}localhost:${published}${name ? `/${encodeURIComponent(name)}` : ''}`;
}

function imageName(image: string): string {
  const withoutTag = image.split('@')[0].replace(/:[^/]+$/, '');
  const path = withoutTag
    .replace(/^[^/]+[.:][^/]*\//, '')
    .replace(/^library\//, '');

  return IMAGE_ALIASES[path] ?? path;
}
