import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import Ytdlp from '../../modules/ytdlp';

const LAST_UPDATE_KEY = 'pmc:ytdlp-last-update';
const AUTO_UPDATE_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type EngineState =
  | { kind: 'initializing' }
  | { kind: 'updating' }
  | { kind: 'ready'; version: string | null; message?: string }
  | { kind: 'failed'; message: string };

/**
 * Extracts yt-dlp/ffmpeg on first launch and keeps yt-dlp current: YouTube changes often,
 * and an outdated yt-dlp is the most common cause of failed downloads.
 */
export function useYtdlp() {
  const [state, setState] = useState<EngineState>({ kind: 'initializing' });

  const update = useCallback(async (manual: boolean) => {
    setState({ kind: 'updating' });
    try {
      const result = await Ytdlp.update();
      await AsyncStorage.setItem(LAST_UPDATE_KEY, String(Date.now()));
      const message = !manual
        ? undefined
        : result.status === 'DONE'
          ? `yt-dlp atualizado para ${result.version ?? 'a última versão'}`
          : 'yt-dlp já está na versão mais recente';
      setState({ kind: 'ready', version: result.version, message });
    } catch (e) {
      // A failed update is not fatal: the current yt-dlp still works.
      const message = manual ? `Falha ao atualizar: ${(e as Error).message}` : undefined;
      setState({ kind: 'ready', version: Ytdlp.version(), message });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await Ytdlp.init();
      } catch (e) {
        if (!cancelled) setState({ kind: 'failed', message: (e as Error).message });
        return;
      }
      if (cancelled) return;

      const last = Number((await AsyncStorage.getItem(LAST_UPDATE_KEY)) ?? 0);
      if (Date.now() - last > AUTO_UPDATE_INTERVAL_MS) {
        await update(false);
      } else {
        setState({ kind: 'ready', version: Ytdlp.version() });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [update]);

  return { state, update: () => update(true) };
}
