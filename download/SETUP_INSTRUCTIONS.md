# CvSU Facility Services and Maintenance Request System

## Setup Instructions

### Prerequisites
- Node.js 18+ or Bun installed
- Git (optional)

### Installation Steps

1. **Extract the ZIP file**
   ```bash
   unzip cvsu-facility-system.zip
   cd my-project
   ```

2. **Install dependencies**
   ```bash
   bun install
   # OR if using npm
   npm install
   ```

3. **Initialize the database**
   ```bash
   bun run db:push
   bun run db:seed
   # OR if using npm
   npx prisma db push
   npx prisma db seed
   ```

4. **Start the development server**
   ```bash
   bun run dev
   # OR if using npm
   npm run dev
   ```

5. **Open in browser**
   Navigate to `http://localhost:3000`

## Test Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@cvsu.edu.ph | password123 |
| GSO Staff | gso@cvsu.edu.ph | password123 |
| Professor (CEIT) | faculty.ceit@cvsu.edu.ph | password123 |
| Professor (CAS) | faculty.cas@cvsu.edu.ph | password123 |
| Student 1 | student1@cvsu.edu.ph | password123 |
| Student 2 | student2@cvsu.edu.ph | password123 |

## Features

### User Roles
- **Student** - Submit and track facility reports
- **School Employee** - Submit and track facility reports
- **Professor** - Review department reports, forward to GSO
- **GSO Staff** - Handle maintenance requests, update status
- **Admin** - Full system access

### Key Features
- User registration with role selection
- Anonymous reporting option
- Ticket number tracking (CvSU-YYYY-MM-XXXX format)
- Status workflow tracking
- AI chatbot assistance
- Feedback system for resolved reports

## Troubleshooting

### Port 3000 already in use
```bash
# Kill process on port 3000
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Linux/Mac
lsof -i :3000
kill -9 <PID>
```

### Database issues
```bash
# Reset database
rm -rf db/custom.db
bun run db:push
bun run db:seed
```

### Windows Firewall
If Windows Firewall blocks the application:
1. Open Windows Defender Firewall
2. Click "Allow an app through firewall"
3. Click "Change Settings" → "Allow another app"
4. Browse to find `bun.exe` (usually in `%USERPROFILE%\.bun\bin\`)
5. Add it and ensure both Private and Public are checked

## Technology Stack
- Next.js 16 with App Router
- TypeScript
- Tailwind CSS + shadcn/ui
- Prisma ORM with SQLite
- NextAuth.js for authentication
- AI SDK for chatbot

---
© 2024 Cavite State University - General Services Office
