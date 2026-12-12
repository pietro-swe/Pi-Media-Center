import { useCallback, useEffect, useRef, useState } from 'react';

import Ytdlp, { type DownloadPhase, type DownloadResult } from '../../modules/ytdlp';
import type { ParsedVideoUrl } from '../lib/url';

export type DownloadState =
  | { kind: 'idle' }
  | {
      kind: 'running';
      id: string;
      phase: DownloadPhase;
      percent: number;
      etaSeconds: number;
      /** 1-based index of the stream being downloaded (YouTube: 1 = video, 2 = audio). */
      stream: number;
    }
  | { kind: 'done'; result: DownloadResult; video: ParsedVideoUrl }
  | { kind: 'canceled' }
  | { kind: 'error'; message: string };

export function useDownload(onDone: (result: DownloadResult, video: ParsedVideoUrl) => void) {
  const [state, setState] = useState<DownloadState>({ kind: 'idle' });
  const currentId = useRef<string | null>(null);

  useEffect(() => {
    const sub = Ytdlp.addListener('onProgress', (event) => {
      if (event.id !== currentId.current) return;
      setState((prev) => {
        if (prev.kind !== 'running') return prev;
        // A new stream starts either with yt-dlp's "Destination:" line or, if that line is not
        // forwarded, with the percentage dropping back to ~0 after reaching ~100.
        const destination = event.line.startsWith('[download] Destination:');
        const restarted = !destination && event.percent >= 0 && prev.percent >= 90 && event.percent < 10;
        const nextStream = (destination && prev.percent > 0) || restarted;
        return {
          ...prev,
          phase: event.phase,
          percent: destination ? 0 : event.percent >= 0 ? event.percent : prev.percent,
          etaSeconds: event.etaSeconds,
          stream: nextStream ? prev.stream + 1 : prev.stream,
        };
      });
    });
    return () => sub.remove();
  }, []);

  const start = useCallback(async (video: ParsedVideoUrl) => {
    const id = `${video.platform}-${video.id}-${Date.now()}`;
    currentId.current = id;
    setState({ kind: 'running', id, phase: 'preparing', percent: -1, etaSeconds: -1, stream: 1 });
    try {
      const result = await Ytdlp.download(video.url, id);
      setState({ kind: 'done', result, video });
      onDone(result, video);
    } catch (e) {
      const err = e as { code?: string; message?: string };
      setState(
        err.code === 'CANCELED'
          ? { kind: 'canceled' }
          : { kind: 'error', message: err.message ?? 'Erro desconhecido' }
      );
    } finally {
      if (currentId.current === id) currentId.current = null;
    }
  }, [onDone]);

  const cancel = useCallback(() => {
    if (currentId.current) Ytdlp.cancel(currentId.current);
  }, []);

  const reset = useCallback(() => setState({ kind: 'idle' }), []);

  return { state, start, cancel, reset };
}
