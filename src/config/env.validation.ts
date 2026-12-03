export interface Env {
  PORT: number;
  HOST: string;
  CORS_ORIGINS: string[];
  ADMIN_TOKEN: string;
  /** Secret path segment of the catalog URL. The app is given the full address once. */
  CATALOG_TOKEN: string;
  DATABASE_HOST: string;
  DATABASE_PORT: number;
  DATABASE_USER: string;
  DATABASE_PASSWORD: string;
  DATABASE_NAME: string;
  /** Where audio and covers live. Local disk is served by this process, S3 compatible storage is optional. */
  STORAGE: StorageEnv | null;
  /** Folder the daily episode generator writes into. Needed by the ingest step only. */
  EPISODES_DIR: string | null;
  /** Absolute path of the Firebase service account key. Without it pushes are skipped. */
  FIREBASE_SERVICE_ACCOUNT_FILE: string | null;
}

export interface LocalStorageEnv {
  driver: 'local';
  /** Absolute folder that holds the files. */
  dir: string;
  /** Public address of this server, for example the Tailscale Funnel URL, without a trailing slash. */
  publicBaseUrl: string;
}

export interface S3StorageEnv {
  driver: 's3';
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Public base URL the app downloads from, without a trailing slash. */
  publicBaseUrl: string;
}

export type StorageEnv = LocalStorageEnv | S3StorageEnv;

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

function isLocalhost(url: string): boolean {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(url);
}

/** Public URLs must be https, except for a local development address. */
function readPublicUrl(value: unknown, name: string): string {
  const url = readString(value, name);
  if (!/^https:\/\/[^\s/]+/.test(url) && !isLocalhost(url)) throw new Error(`${name} must be an https URL`);
  return url.replace(/\/+$/, '');
}

const S3_KEYS = ['S3_ENDPOINT', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET'] as const;

function isSet(config: Record<string, unknown>, key: string): boolean {
  return typeof config[key] === 'string' && config[key] !== '';
}

/**
 * Local disk is the default: set STORAGE_DIR and PUBLIC_BASE_URL. S3 settings select an
 * S3 compatible service instead, all or nothing. Setting both is a mistake worth failing on.
 */
function readStorage(config: Record<string, unknown>): StorageEnv | null {
  const s3Present = S3_KEYS.filter((key) => isSet(config, key));
  const local = isSet(config, 'STORAGE_DIR');
  if (local && s3Present.length > 0) throw new Error('set either STORAGE_DIR or the S3_* settings, not both');

  if (local) {
    const dir = readString(config.STORAGE_DIR, 'STORAGE_DIR');
    if (!dir.startsWith('/')) throw new Error('STORAGE_DIR must be an absolute path');
    return { driver: 'local', dir, publicBaseUrl: readPublicUrl(config.PUBLIC_BASE_URL, 'PUBLIC_BASE_URL') };
  }
  if (s3Present.length === 0) return null;
  const missing = S3_KEYS.filter((key) => !s3Present.includes(key));
  if (missing.length > 0) throw new Error(`storage is partly configured, missing ${missing.join(', ')}`);
  return {
    driver: 's3',
    endpoint: readPublicUrl(config.S3_ENDPOINT, 'S3_ENDPOINT'),
    region: readString(config.S3_REGION, 'S3_REGION', 'auto'),
    accessKeyId: readString(config.S3_ACCESS_KEY_ID, 'S3_ACCESS_KEY_ID'),
    secretAccessKey: readString(config.S3_SECRET_ACCESS_KEY, 'S3_SECRET_ACCESS_KEY'),
    bucket: readString(config.S3_BUCKET, 'S3_BUCKET'),
    publicBaseUrl: readPublicUrl(config.PUBLIC_BASE_URL, 'PUBLIC_BASE_URL'),
  };
}

function readCatalogToken(value: unknown): string {
  const token = readSecret(value, 'CATALOG_TOKEN', MIN_ADMIN_TOKEN_LENGTH);
  if (!/^[A-Za-z0-9_-]+$/.test(token)) throw new Error('CATALOG_TOKEN may only contain letters, digits, - and _');
  return token;
}

function readOptionalAbsolutePath(value: unknown, name: string): string | null {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || !value.startsWith('/')) throw new Error(`${name} must be an absolute path`);
  return value;
}

export function validateEnv(config: Record<string, unknown>): Env {
  return {
    PORT: readPort(config.PORT, 'PORT', 3100),
    // The admin API is meant for this machine only, so it binds to loopback by default.
    HOST: readString(config.HOST, 'HOST', '127.0.0.1'),
    CORS_ORIGINS: readList(config.CORS_ORIGINS),
    ADMIN_TOKEN: readSecret(config.ADMIN_TOKEN, 'ADMIN_TOKEN', MIN_ADMIN_TOKEN_LENGTH),
    CATALOG_TOKEN: readCatalogToken(config.CATALOG_TOKEN),
    DATABASE_HOST: readString(config.DATABASE_HOST, 'DATABASE_HOST', 'localhost'),
    DATABASE_PORT: readPort(config.DATABASE_PORT, 'DATABASE_PORT', 5432),
    DATABASE_USER: readString(config.DATABASE_USER, 'DATABASE_USER', 'earmark'),
    DATABASE_PASSWORD: readString(config.DATABASE_PASSWORD, 'DATABASE_PASSWORD'),
    DATABASE_NAME: readString(config.DATABASE_NAME, 'DATABASE_NAME', 'earmark'),
    STORAGE: readStorage(config),
    EPISODES_DIR: readOptionalAbsolutePath(config.EPISODES_DIR, 'EPISODES_DIR'),
    FIREBASE_SERVICE_ACCOUNT_FILE: readOptionalAbsolutePath(config.FIREBASE_SERVICE_ACCOUNT_FILE, 'FIREBASE_SERVICE_ACCOUNT_FILE'),
  };
}
