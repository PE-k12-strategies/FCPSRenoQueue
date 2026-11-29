import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))

/**
 * Admin and public are two builds of this same project.
 * `npm run dev` / `build:admin` use `.env.admin`.
 * `npm run dev:public` / `build:public` use `.env.public`.
 * Shared UI stays in `src/components`. Only `src/edition/*.<edition>.tsx`
 * is swapped here, so admin-only modules are absent from the public bundle.
 */
export default defineConfig(({ mode }) => {
  const edition = loadEnv(mode, root, 'VITE_').VITE_APP_EDITION
  if (edition !== 'admin' && edition !== 'public') {
    throw new Error(
      `VITE_APP_EDITION must be "admin" or "public" for mode "${mode}". Use npm run dev, dev:public, build:admin, or build:public.`,
    )
  }

  const editionFile = (name: string) =>
    path.resolve(root, `src/edition/${name}.${edition}.tsx`)

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@edition/shell': editionFile('shell'),
        '@edition/sidebar': editionFile('sidebar'),
      },
    },
  }
})
