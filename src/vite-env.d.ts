/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The light watch's tiny file; the site's own unless a lab says otherwise. */
  readonly VITE_BEAT?: string;
  /** Where desk.json and the big files are. */
  readonly VITE_FILES?: string;
}
