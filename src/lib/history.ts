import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Platform } from './url';

export type HistoryItem = {
  uri: string;
  title: string;
  mimeType: string;
  sizeBytes: number;
  platform: Platform;
  downloadedAt: number;
};

const KEY = 'pmc:history';
const MAX_ITEMS = 30;

export async function loadHistory(): Promise<HistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
  } catch {
    return [];
  }
}

export async function saveHistory(items: HistoryItem[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
}

export function addToHistory(items: HistoryItem[], item: HistoryItem): HistoryItem[] {
  return [item, ...items.filter((i) => i.uri !== item.uri)].slice(0, MAX_ITEMS);
}
