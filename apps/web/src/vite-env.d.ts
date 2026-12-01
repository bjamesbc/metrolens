/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the MetroLens API. Defaults to the local API when unset. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
