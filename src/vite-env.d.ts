/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MAPBOX_TOKEN?: string
  readonly VITE_APP_EDITION?: 'admin' | 'public'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
