import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

// Copies the runtime assets next to the standalone server. This exists
// because `cp -r` is a shell builtin that doesn't exist on Windows (where
// `cp` recurses by default and rejects `-r`), which made `bun run build`
// exit 1 on the last step even though `next build` had succeeded.
const root = process.cwd()
const standalone = join(root, '.next', 'standalone')

if (!existsSync(standalone)) {
  console.error('standalone build not found at .next/standalone — did `next build` run?')
  process.exit(1)
}

// .next/standalone/.next/static  <- .next/static
mkdirSync(join(standalone, '.next'), { recursive: true })
cpSync(join(root, '.next', 'static'), join(standalone, '.next', 'static'), { recursive: true })

// .next/standalone/public  <- public
cpSync(join(root, 'public'), join(standalone, 'public'), { recursive: true })

console.log('Copied .next/static and public into .next/standalone')
