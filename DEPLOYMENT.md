# CvSU Facility Services - Deployment Guide

## Option 1: Deploy to Vercel (Recommended - Easiest)

1. Push your code to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit - CvSU Facility Services"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/cvsu-facility-services.git
   git push -u origin main
   ```

2. Go to https://vercel.com and sign up/login with GitHub

3. Click "Import Project" → Select your repository

4. Add Environment Variables in Vercel:
   - DATABASE_URL: Your database connection string
   - NEXTAUTH_SECRET: A random secret key (generate with: openssl rand -base64 32)
   - NEXTAUTH_URL: Your production URL (e.g., https://cvsu-facility-services.vercel.app)

5. Click "Deploy"

## Option 2: Deploy to a VPS/Server

### Prerequisites
- Node.js 18+ or Bun installed
- PostgreSQL or MySQL database (or keep SQLite for small deployments)

### Steps:

1. Build the production version:
   ```bash
   bun run build
   ```

2. Copy these files to your server:
   - `.next/standalone/` folder
   - `.next/static/` folder (copy to .next/standalone/.next/static)
   - `public/` folder (copy to .next/standalone/public)
   - `prisma/` folder
   - `package.json`

3. On the server, run:
   ```bash
   # Install dependencies
   bun install --production
   
   # Generate Prisma client
   bun run db:generate
   
   # Start the server
   PORT=3000 NODE_ENV=production bun .next/standalone/server.js
   ```

## Option 3: Docker Deployment

Create a `Dockerfile`:

```dockerfile
FROM oven/bun:1 AS base
WORKDIR /app

# Install dependencies
FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Build
FROM base AS builder
COPY . .
RUN bun run db:generate
RUN bun run build

# Run
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/db ./db

EXPOSE 3000
CMD ["bun", "server.js"]
```

Build and run:
```bash
docker build -t cvsu-facility-services .
docker run -p 3000:3000 cvsu-facility-services
```

## Option 4: Export as ZIP for Local Development

Run this command to create a downloadable ZIP:
```bash
# Create a clean export (excluding node_modules and build artifacts)
zip -r cvsu-facility-services.zip . \
  -x "node_modules/*" \
  -x ".next/*" \
  -x "*.log" \
  -x ".git/*"
```

## Environment Variables Required

Create a `.env` file with:
```
# Supabase Postgres (Settings → Database → Connection string → Session pooler)
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@<pooler-host>:5432/postgres?pgbouncer=true&connection_limit=1"
DIRECT_DATABASE_URL="postgresql://postgres.<project-ref>:<password>@<db-host>:5432/postgres"

# Supabase Storage (Settings → API) — report documents/photos live in PRIVATE
# buckets and are served through the authenticated /api/files endpoint
SUPABASE_URL="https://<project-ref>.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"

# NextAuth — REQUIRED. The app refuses to start in production without
# NEXTAUTH_SECRET (generate with: openssl rand -base64 32)
NEXTAUTH_SECRET="<random-32-byte-base64>"
NEXTAUTH_URL="http://localhost:3000"
```

Note: report files are no longer stored in SQLite or in public buckets — the
system runs on Supabase Postgres with private storage exclusively.

## Post-Deployment Setup

1. Run database migrations:
   ```bash
   bun run db:push
   bun run db:seed
   ```

2. Report files uploaded before Oct 2026 were migrated to the private
   `/api/files/...` scheme by `prisma/migrate-files-to-private.mjs`; new
   uploads are stored private automatically.

2. Default admin account:
   - Email: admin@cvsu.edu.ph
   - Password: password123
   - **IMPORTANT: Change this password after first login!**

## Database Options

### PostgreSQL via Supabase (Current — what the system runs on)
- `prisma/schema.prisma` provider is `postgresql` with a `directUrl`
- Both `DATABASE_URL` (pooled) and `DIRECT_DATABASE_URL` (migrations) are required
- Storage buckets `report-documents` / `report-images` are created private on
  first upload; keep the service-role key server-side only

### Other databases
SQLite/MySQL are not wired up anymore: the schema targets PostgreSQL
(`enum` types, `directUrl`). Switching providers means editing
`prisma/schema.prisma` and reworking the storage assumptions in
`prisma/migrate-files-to-private.mjs`.

## Need Help?
- GitHub Issues: https://github.com/YOUR_USERNAME/cvsu-facility-services/issues
- Documentation: Check the README.md
