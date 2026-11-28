export interface Env {
  PORT: number;
  HOST: string;
  CORS_ORIGINS: string[];
  ADMIN_TOKEN: string;
  DATABASE_HOST: string;
  DATABASE_PORT: number;
  DATABASE_USER: string;
  DATABASE_PASSWORD: string;
  DATABASE_NAME: string;
  /** Object storage is optional until the first upload. Any S3 compatible provider works. */
  STORAGE: StorageEnv | null;
}

export interface StorageEnv {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Public base URL the app uses to download objects, without a trailing slash. */
  publicBaseUrl: string;
}

const MIN_ADMIN_TOKEN_LENGTH = 32;

function readPort(value: unknown, name: string, fallback: number): number {
  if (value === undefined || value === '') return fallback;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be a valid port number, received ${JSON.stringify(value)}`);
  }
  return port;
}

function readString(value: unknown, name: string, fallback?: string): string {
  if (typeof value === 'string' && value.length > 0) return value;
  if (fallback !== undefined) return fallback;
  throw new Error(`${name} is required`);
}

/** Comma separated list, blank entries are dropped. */
function readList(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function readSecret(value: unknown, name: string, minLength: number): string {
  const secret = readString(value, name);
  if (secret.length < minLength) {
    throw new Error(`${name} must be at least ${minLength} characters long`);
  }
  return secret;
}

function readHttpsUrl(value: unknown, name: string): string {
  const url = readString(value, name);
  if (!/^https:\/\/[^\s/]+/.test(url)) throw new Error(`${name} must be an https URL`);
  return url.replace(/\/+$/, '');
}

const STORAGE_KEYS = ['S3_ENDPOINT', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET', 'PUBLIC_BASE_URL'] as const;

/** All storage settings together, or none at all. A half configured bucket is a mistake worth failing on. */
function readStorage(config: Record<string, unknown>): StorageEnv | null {
  const present = STORAGE_KEYS.filter((key) => typeof config[key] === 'string' && config[key] !== '');
  if (present.length === 0) return null;
  const missing = STORAGE_KEYS.filter((key) => !present.includes(key));
  if (missing.length > 0) throw new Error(`storage is partly configured, missing ${missing.join(', ')}`);
  return {
    endpoint: readHttpsUrl(config.S3_ENDPOINT, 'S3_ENDPOINT'),
    region: readString(config.S3_REGION, 'S3_REGION', 'auto'),
    accessKeyId: readString(config.S3_ACCESS_KEY_ID, 'S3_ACCESS_KEY_ID'),
    secretAccessKey: readString(config.S3_SECRET_ACCESS_KEY, 'S3_SECRET_ACCESS_KEY'),
    bucket: readString(config.S3_BUCKET, 'S3_BUCKET'),
    publicBaseUrl: readHttpsUrl(config.PUBLIC_BASE_URL, 'PUBLIC_BASE_URL'),
  };
}

export function validateEnv(config: Record<string, unknown>): Env {
  return {
    PORT: readPort(config.PORT, 'PORT', 3100),
    // The admin API is meant for this machine only, so it binds to loopback by default.
    HOST: readString(config.HOST, 'HOST', '127.0.0.1'),
    CORS_ORIGINS: readList(config.CORS_ORIGINS),
    ADMIN_TOKEN: readSecret(config.ADMIN_TOKEN, 'ADMIN_TOKEN', MIN_ADMIN_TOKEN_LENGTH),
    DATABASE_HOST: readString(config.DATABASE_HOST, 'DATABASE_HOST', 'localhost'),
    DATABASE_PORT: readPort(config.DATABASE_PORT, 'DATABASE_PORT', 5432),
    DATABASE_USER: readString(config.DATABASE_USER, 'DATABASE_USER', 'earmark'),
    DATABASE_PASSWORD: readString(config.DATABASE_PASSWORD, 'DATABASE_PASSWORD'),
    DATABASE_NAME: readString(config.DATABASE_NAME, 'DATABASE_NAME', 'earmark'),
    STORAGE: readStorage(config),
  };
}
