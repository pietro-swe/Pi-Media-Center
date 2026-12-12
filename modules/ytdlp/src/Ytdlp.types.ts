export type DownloadPhase = 'preparing' | 'downloading' | 'merging' | 'saving';

export type ProgressEvent = {
  id: string;
  /** 0–100, or -1 before yt-dlp reports any progress. Resets for each stream (video, then audio). */
  percent: number;
  /** Seconds left for the current stream, or -1 when unknown. */
  etaSeconds: number;
  phase: DownloadPhase;
  /** Raw yt-dlp output line. */
  line: string;
};

export type DownloadResult = {
  /** content:// URI of the video in Movies/Pi Media Center. */
  uri: string;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
};

export type UpdateResult = {
  status: 'DONE' | 'ALREADY_UP_TO_DATE' | 'UNKNOWN';
  version: string | null;
};

export type YtdlpErrorCode =
  | 'INIT_FAILED'
  | 'UPDATE_FAILED'
  | 'CANCELED'
  | 'DOWNLOAD_FAILED'
  | 'NO_OUTPUT'
  | 'SAVE_FAILED';

export type YtdlpModuleEvents = {
  onProgress: (event: ProgressEvent) => void;
};
