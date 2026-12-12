import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import Ytdlp, { type DownloadResult } from './modules/ytdlp';
import { useDownload, type DownloadState } from './src/hooks/useDownload';
import { useYtdlp, type EngineState } from './src/hooks/useYtdlp';
import { formatBytes, formatEta } from './src/lib/format';
import { addToHistory, loadHistory, saveHistory, type HistoryItem } from './src/lib/history';
import { findVideoUrl, type ParsedVideoUrl } from './src/lib/url';

const PLATFORM_LABEL = { youtube: 'YouTube', x: 'X' } as const;

type Theme = ReturnType<typeof makeTheme>;

function makeTheme(dark: boolean) {
  return {
    bg: dark ? '#0E0F13' : '#F5F6F8',
    card: dark ? '#1A1C22' : '#FFFFFF',
    text: dark ? '#F2F3F5' : '#14161A',
    muted: dark ? '#9097A3' : '#5F6672',
    border: dark ? '#2A2D35' : '#DDE1E6',
    accent: '#4F7DF3',
    accentText: '#FFFFFF',
    danger: '#E5484D',
    success: '#30A46C',
  };
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Home />
    </SafeAreaProvider>
  );
}

function Home() {
  const dark = useColorScheme() === 'dark';
  const theme = useMemo(() => makeTheme(dark), [dark]);
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const engine = useYtdlp();
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    loadHistory().then(setHistory);
  }, []);

  const onDone = useCallback((result: DownloadResult, video: ParsedVideoUrl) => {
    setHistory((prev) => {
      const next = addToHistory(prev, {
        uri: result.uri,
        title: result.title,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
        platform: video.platform,
        downloadedAt: Date.now(),
      });
      saveHistory(next);
      return next;
    });
  }, []);

  const download = useDownload(onDone);
  const parsed = findVideoUrl(input);
  const running = download.state.kind === 'running';
  const engineReady = engine.state.kind === 'ready';
  const canDownload = engineReady && !running && parsed !== null;

  const paste = async () => {
    const text = await Clipboard.getStringAsync();
    setInput(text.trim());
    if (download.state.kind !== 'running') download.reset();
  };

  const start = () => {
    if (!parsed) return;
    download.start(parsed);
  };

  const open = (uri: string, mimeType: string) => {
    try {
      Ytdlp.open(uri, mimeType);
    } catch (e) {
      Alert.alert('Não foi possível abrir', (e as Error).message);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior="height">
      <StatusBar style={dark ? 'light' : 'dark'} />
      <FlatList
        data={history}
        keyExtractor={(item) => item.uri}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>Pi Media Center</Text>
            <EngineLine state={engine.state} theme={theme} onUpdate={engine.update} busy={running} />

            <View style={styles.card}>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  value={input}
                  onChangeText={setInput}
                  placeholder="Cole o link do YouTube ou do X"
                  placeholderTextColor={theme.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  returnKeyType="go"
                  onSubmitEditing={start}
                  editable={!running}
                />
                <Pressable style={styles.secondaryButton} onPress={paste} disabled={running}>
                  <Text style={styles.secondaryButtonText}>Colar</Text>
                </Pressable>
              </View>

              <Text style={styles.hint}>
                {input.trim() === ''
                  ? 'Qualidade máxima até 1080p60'
                  : parsed
                    ? `Vídeo do ${PLATFORM_LABEL[parsed.platform]} · qualidade máxima até 1080p60`
                    : 'Link não reconhecido'}
              </Text>

              {running ? (
                <Pressable style={[styles.primaryButton, styles.dangerButton]} onPress={download.cancel}>
                  <Text style={styles.primaryButtonText}>Cancelar</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={[styles.primaryButton, !canDownload && styles.disabled]}
                  onPress={start}
                  disabled={!canDownload}
                >
                  <Text style={styles.primaryButtonText}>Baixar</Text>
                </Pressable>
              )}

              <DownloadStatus state={download.state} theme={theme} styles={styles} onOpen={open} />
            </View>

            {history.length > 0 && <Text style={styles.sectionTitle}>Downloads recentes</Text>}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable style={styles.historyItem} onPress={() => open(item.uri, item.mimeType)}>
            <Text style={styles.historyTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={styles.historyMeta}>
              {PLATFORM_LABEL[item.platform]} · {formatBytes(item.sizeBytes)} ·{' '}
              {new Date(item.downloadedAt).toLocaleDateString('pt-BR')}
            </Text>
          </Pressable>
        )}
      />
    </KeyboardAvoidingView>
  );
}

function EngineLine({
  state,
  theme,
  onUpdate,
  busy,
}: {
  state: EngineState;
  theme: Theme;
  onUpdate: () => void;
  busy: boolean;
}) {
  const text =
    state.kind === 'initializing'
      ? 'Preparando o yt-dlp (só demora na primeira vez)…'
      : state.kind === 'updating'
        ? 'Atualizando o yt-dlp…'
        : state.kind === 'failed'
          ? `Falha ao iniciar: ${state.message}`
          : (state.message ?? `yt-dlp ${state.version ?? '(versão embutida)'}`);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 8 }}>
      {(state.kind === 'initializing' || state.kind === 'updating') && (
        <ActivityIndicator size="small" color={theme.muted} />
      )}
      <Text
        style={{ flex: 1, color: state.kind === 'failed' ? theme.danger : theme.muted, fontSize: 13 }}
        numberOfLines={2}
      >
        {text}
      </Text>
      {state.kind === 'ready' && !busy && (
        <Pressable onPress={onUpdate} hitSlop={8}>
          <Text style={{ color: theme.accent, fontSize: 13, fontWeight: '600' }}>Atualizar</Text>
        </Pressable>
      )}
    </View>
  );
}

function DownloadStatus({
  state,
  theme,
  styles,
  onOpen,
}: {
  state: DownloadState;
  theme: Theme;
  styles: ReturnType<typeof makeStyles>;
  onOpen: (uri: string, mimeType: string) => void;
}) {
  switch (state.kind) {
    case 'idle':
      return null;
    case 'canceled':
      return <Text style={[styles.status, { color: theme.muted }]}>Download cancelado.</Text>;
    case 'error':
      return <Text style={[styles.status, { color: theme.danger }]}>Erro: {state.message}</Text>;
    case 'done':
      return (
        <View style={styles.statusBox}>
          <Text style={[styles.status, { color: theme.success }]}>
            Salvo na galeria (Movies/Pi Media Center) · {formatBytes(state.result.sizeBytes)}
          </Text>
          <Text style={styles.doneTitle} numberOfLines={2}>
            {state.result.title}
          </Text>
          <Pressable onPress={() => onOpen(state.result.uri, state.result.mimeType)} hitSlop={8}>
            <Text style={{ color: theme.accent, fontWeight: '600', marginTop: 6 }}>Abrir vídeo</Text>
          </Pressable>
        </View>
      );
    case 'running': {
      const label =
        state.phase === 'preparing'
          ? 'Buscando informações do vídeo…'
          : state.phase === 'merging' || (state.phase === 'downloading' && state.percent >= 100)
            ? 'Juntando áudio e vídeo…'
            : state.phase === 'saving'
              ? 'Salvando na galeria…'
              : `Baixando${state.stream > 1 ? ` (parte ${state.stream})` : ''} · ${state.percent.toFixed(1)}%${
                  state.etaSeconds > 0 ? ` · ${formatEta(state.etaSeconds)}` : ''
                }`;
      const determinate = state.phase === 'downloading' && state.percent >= 0 && state.percent < 100;
      return (
        <View style={styles.statusBox}>
          <Text style={[styles.status, { color: theme.text }]}>{label}</Text>
          <View style={styles.progressTrack}>
            {determinate ? (
              <View style={[styles.progressFill, { width: `${state.percent}%` }]} />
            ) : (
              <ActivityIndicator size="small" color={theme.accent} style={{ alignSelf: 'flex-start' }} />
            )}
          </View>
        </View>
      );
    }
  }
}

function makeStyles(t: Theme) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },
    content: { paddingHorizontal: 20 },
    title: { fontSize: 28, fontWeight: '700', color: t.text, marginBottom: 4 },
    card: {
      backgroundColor: t.card,
      borderRadius: 16,
      padding: 16,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
    },
    inputRow: { flexDirection: 'row', gap: 8 },
    input: {
      flex: 1,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: t.text,
      fontSize: 15,
    },
    hint: { color: t.muted, fontSize: 13, marginTop: 8, marginBottom: 14 },
    primaryButton: {
      backgroundColor: t.accent,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
    },
    dangerButton: { backgroundColor: t.danger },
    primaryButtonText: { color: t.accentText, fontSize: 16, fontWeight: '700' },
    secondaryButton: {
      borderRadius: 10,
      paddingHorizontal: 14,
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: t.border,
    },
    secondaryButtonText: { color: t.text, fontWeight: '600' },
    disabled: { opacity: 0.4 },
    statusBox: { marginTop: 16 },
    status: { fontSize: 14 },
    doneTitle: { color: t.text, fontSize: 15, fontWeight: '600', marginTop: 4 },
    progressTrack: {
      marginTop: 10,
      height: 6,
      borderRadius: 3,
      backgroundColor: t.border,
      overflow: 'visible',
      justifyContent: 'center',
    },
    progressFill: { height: 6, borderRadius: 3, backgroundColor: t.accent },
    sectionTitle: { color: t.muted, fontSize: 13, fontWeight: '600', marginTop: 28, marginBottom: 8 },
    historyItem: {
      backgroundColor: t.card,
      borderRadius: 12,
      padding: 14,
      marginBottom: 8,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
    },
    historyTitle: { color: t.text, fontSize: 15, fontWeight: '500' },
    historyMeta: { color: t.muted, fontSize: 12, marginTop: 4 },
  });
}
