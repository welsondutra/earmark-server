import { validateEnv } from './env.validation.js';

const TOKEN = 'a'.repeat(32);
const BASE = { ADMIN_TOKEN: TOKEN, CATALOG_TOKEN: 'c'.repeat(32), DATABASE_PASSWORD: 'secret' };

describe('validateEnv', () => {
  it('applies defaults and binds to loopback', () => {
    const env = validateEnv(BASE);
    expect(env.PORT).toBe(3100);
    expect(env.HOST).toBe('127.0.0.1');
  });

  it('requires the admin token', () => {
    expect(() => validateEnv({ DATABASE_PASSWORD: 'secret', CATALOG_TOKEN: 'c'.repeat(32) })).toThrow('ADMIN_TOKEN is required');
  });

  it('requires the database password', () => {
    expect(() => validateEnv({ ADMIN_TOKEN: TOKEN, CATALOG_TOKEN: 'c'.repeat(32) })).toThrow('DATABASE_PASSWORD is required');
  });

  it('defaults the database connection to localhost', () => {
    const env = validateEnv(BASE);
    expect(env.DATABASE_HOST).toBe('localhost');
    expect(env.DATABASE_PORT).toBe(5432);
    expect(env.DATABASE_USER).toBe('earmark');
    expect(env.DATABASE_NAME).toBe('earmark');
  });

  it('rejects an invalid database port', () => {
    expect(() => validateEnv({ ...BASE, DATABASE_PORT: '0' })).toThrow('DATABASE_PORT');
  });

  it('rejects a short admin token', () => {
    expect(() => validateEnv({ ...BASE, ADMIN_TOKEN: 'short' })).toThrow('at least 32 characters');
  });

  it('requires a long catalog token made of URL safe characters', () => {
    expect(() => validateEnv({ ...BASE, CATALOG_TOKEN: undefined })).toThrow('CATALOG_TOKEN is required');
    expect(() => validateEnv({ ...BASE, CATALOG_TOKEN: 'short' })).toThrow('at least 32 characters');
    expect(() => validateEnv({ ...BASE, CATALOG_TOKEN: 'a/b'.padEnd(40, 'x') })).toThrow('letters, digits');
  });

  it('rejects invalid ports', () => {
    expect(() => validateEnv({ ...BASE, PORT: 'abc' })).toThrow('PORT must be a valid port');
    expect(() => validateEnv({ ...BASE, PORT: '70000' })).toThrow('PORT');
  });

  it('keeps CORS closed unless origins are configured', () => {
    expect(validateEnv(BASE).CORS_ORIGINS).toEqual([]);
    expect(validateEnv({ ...BASE, CORS_ORIGINS: '' }).CORS_ORIGINS).toEqual([]);
  });

  it('parses a comma separated list of origins', () => {
    const env = validateEnv({ ...BASE, CORS_ORIGINS: 'http://localhost:3001, https://admin.example.com,,' });
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3001', 'https://admin.example.com']);
  });

  it('reads the episodes folder as an optional absolute path', () => {
    expect(validateEnv(BASE).EPISODES_DIR).toBeNull();
    expect(validateEnv({ ...BASE, EPISODES_DIR: '/data/output' }).EPISODES_DIR).toBe('/data/output');
    expect(() => validateEnv({ ...BASE, EPISODES_DIR: 'output' })).toThrow('EPISODES_DIR must be an absolute path');
  });

  it('treats the Firebase key as optional and wants an absolute path', () => {
    expect(validateEnv(BASE).FIREBASE_SERVICE_ACCOUNT_FILE).toBeNull();
    expect(validateEnv({ ...BASE, FIREBASE_SERVICE_ACCOUNT_FILE: '/etc/key.json' }).FIREBASE_SERVICE_ACCOUNT_FILE).toBe('/etc/key.json');
    expect(() => validateEnv({ ...BASE, FIREBASE_SERVICE_ACCOUNT_FILE: 'key.json' })).toThrow('absolute path');
  });

  describe('storage', () => {
    const s3 = {
      S3_ENDPOINT: 'https://s3.example.com/',
      S3_ACCESS_KEY_ID: 'id',
      S3_SECRET_ACCESS_KEY: 'secret',
      S3_BUCKET: 'earmark-audio',
      PUBLIC_BASE_URL: 'https://cdn.example.com/',
    };

    it('is disabled when nothing is set', () => {
      expect(validateEnv(BASE).STORAGE).toBeNull();
    });

    it('reads a local disk configuration', () => {
      const env = validateEnv({ ...BASE, STORAGE_DIR: '/var/lib/earmark', PUBLIC_BASE_URL: 'https://pc.tail1234.ts.net/' });
      expect(env.STORAGE).toEqual({ driver: 'local', dir: '/var/lib/earmark', publicBaseUrl: 'https://pc.tail1234.ts.net' });
    });

    it('needs an absolute folder for local storage', () => {
      expect(() => validateEnv({ ...BASE, STORAGE_DIR: 'media', PUBLIC_BASE_URL: 'https://x.example.com' })).toThrow('absolute');
    });

    it('accepts a localhost address for development only', () => {
      const env = validateEnv({ ...BASE, STORAGE_DIR: '/tmp/media', PUBLIC_BASE_URL: 'http://localhost:3100' });
      expect(env.STORAGE?.publicBaseUrl).toBe('http://localhost:3100');
      expect(() => validateEnv({ ...BASE, STORAGE_DIR: '/tmp/media', PUBLIC_BASE_URL: 'http://example.com' })).toThrow('https URL');
    });

    it('reads a complete S3 configuration and trims trailing slashes', () => {
      expect(validateEnv({ ...BASE, ...s3 }).STORAGE).toEqual({
        driver: 's3',
        endpoint: 'https://s3.example.com',
        region: 'auto',
        accessKeyId: 'id',
        secretAccessKey: 'secret',
        bucket: 'earmark-audio',
        publicBaseUrl: 'https://cdn.example.com',
      });
    });

    it('fails when S3 is only partly set', () => {
      expect(() => validateEnv({ ...BASE, S3_BUCKET: 'x' })).toThrow('partly configured, missing S3_ENDPOINT');
    });

    it('refuses local and S3 settings together', () => {
      expect(() => validateEnv({ ...BASE, ...s3, STORAGE_DIR: '/tmp/media' })).toThrow('not both');
    });
  });
});
