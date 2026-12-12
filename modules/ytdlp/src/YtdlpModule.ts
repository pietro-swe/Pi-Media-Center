import { NativeModule, requireNativeModule } from 'expo';

import type { DownloadResult, UpdateResult, YtdlpModuleEvents } from './Ytdlp.types';

declare class YtdlpModule extends NativeModule<YtdlpModuleEvents> {
  /** Extracts the bundled Python/yt-dlp/ffmpeg. Idempotent; call before anything else. */
  init(): Promise<void>;
  /** Updates yt-dlp to the latest stable release from GitHub. */
  update(): Promise<UpdateResult>;
  /** Installed yt-dlp version, or null if it was never updated (bundled version). */
  version(): string | null;
  /** Downloads `url` (≤1080p60) and saves it to Movies/Pi Media Center. `id` is used to cancel. */
  download(url: string, id: string): Promise<DownloadResult>;
  /** Kills the yt-dlp process of download `id`; its promise rejects with code CANCELED. */
  cancel(id: string): boolean;
  /** Opens a saved video in the user's video player. */
  open(uri: string, mimeType: string): void;
}

export default requireNativeModule<YtdlpModule>('Ytdlp');
