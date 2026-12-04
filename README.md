# earmark-server

Ingestion worker and admin API for Earmark, a podcast player for two daily shows.
It watches a folder of finished episodes, encodes the audio to Opus, renders covers,
uploads everything to object storage and publishes a static JSON catalog the mobile
app reads. The app never talks to this machine, so the catalog and the audio stay
reachable when the server is off.

## Stack

- NestJS 12 with TypeScript
- PostgreSQL 16 with TypeORM (source of truth for podcasts and episodes)
- Any S3 compatible object storage (Backblaze B2, Cloudflare R2 or similar), configured by endpoint, bucket and keys
- Vitest and oxlint

## Getting started

```bash
cp .env.example .env        # set ADMIN_TOKEN (32+ characters) and DATABASE_PASSWORD
docker compose up -d db
npm install
npm run start:dev
```

The server binds to `127.0.0.1` by default. Change `HOST` only if you know why.

## Storage

Audio and covers live on local disk (`STORAGE_DIR`) and this server hands them out under
`/media/<folder>/<random>.<ext>` with HTTP range support, so the app can seek and resume.
Every file name is 128 random bits, so a URL cannot be guessed. `PUBLIC_BASE_URL` is the
address the app reaches this machine at. An S3 compatible service can be used instead by
setting the `S3_*` variables.

## Running it at boot

The server and the pass run as systemd user units, so they start after a reboot without anyone logging in.

```bash
mkdir -p ~/.config/earmark && cp .env.example ~/.config/earmark/.env
chmod 600 ~/.config/earmark/.env        # then fill it in
npm run build
scripts/install-systemd.sh              # renders the units for this checkout and enables them
loginctl enable-linger "$USER"          # once, so the units survive logout
```

`earmark-server.service` serves the catalog, the media files and the admin API. `earmark-pass.timer`
runs `npm run pipeline` every 10 minutes: it finds finished episodes, encodes them, draws covers and
releases whatever is due. Use `--dry-run` to render the units without enabling them.

## Scripts

| Script | What it does |
| ------ | ------------ |
| `npm run check` | Type check, lint, tests and build, in that order. |
| `npm run audit:deps` | Fails on high severity advisories in production dependencies. |

## Security notes

- No secret lives in the repository. Configuration comes from the environment and `.env` is ignored.
- Responses carry `helmet` headers and request bodies are validated with a whitelist.
- CORS stays closed unless `CORS_ORIGINS` lists explicit origins.

## Roadmap

- [x] Project scaffold, environment validation, health endpoint
- [x] PostgreSQL connection and database health check
- [x] TypeORM entities and migrations for podcasts and episodes
- [x] Episode discovery from the output folder (`meta.json` plus `READY`)
- [x] Opus encoding and S3 storage layer
- [x] Local disk storage served with range requests
- [x] Encode and store each ingested episode, scheduled for 09:05
- [x] Catalog served as an index plus monthly files under a secret path
- [x] Cover rendering for podcasts and episodes
- [x] Publishing at release time with a notification per show
- [x] Admin API with bearer token auth and rate limiting
- [x] One command that runs a full pass (`npm run pipeline`)
- [x] systemd user units and an install script

## License

MIT
