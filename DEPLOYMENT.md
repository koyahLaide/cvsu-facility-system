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
   - `db/` folder (for SQLite)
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
DATABASE_URL="file:./db/custom.db"
NEXTAUTH_SECRET="your-secret-key-here"
NEXTAUTH_URL="http://localhost:3000"
```

## Post-Deployment Setup

1. Run database migrations:
   ```bash
   bun run db:push
   bun run db:seed
   ```

2. Default admin account:
   - Email: admin@cvsu.edu.ph
   - Password: password123
   - **IMPORTANT: Change this password after first login!**

## Database Options

### SQLite (Current - Good for development/small deployments)
- Already configured
- Database file: `db/custom.db`
- No additional setup needed

### PostgreSQL (Recommended for production)
1. Create PostgreSQL database
2. Update DATABASE_URL in .env:
   ```
   DATABASE_URL="postgresql://user:password@localhost:5432/cvsu_facility"
   ```
3. Run: `bun run db:push`

### MySQL
1. Create MySQL database
2. Update DATABASE_URL:
   ```
   DATABASE_URL="mysql://user:password@localhost:3306/cvsu_facility"
   ```
3. Update prisma/schema.prisma provider to mysql
4. Run: `bun run db:push`

## Need Help?
- GitHub Issues: https://github.com/YOUR_USERNAME/cvsu-facility-services/issues
- Documentation: Check the README.md
