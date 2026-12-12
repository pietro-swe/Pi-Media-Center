# Pi Media Center

App Android pessoal para baixar vídeos do YouTube e do X/Twitter, sem servidor. Basta colar o link e o vídeo sai na **maior qualidade disponível até 1080p60**, preferindo H.264 + AAC. Ele é salvo em `Movies/Pi Media Center`.

## Como funciona
- A interface é em React Native (Expo SDK 58, TypeScript): `App.tsx` e `src/`.
- O módulo nativo local é `modules/ytdlp`, escrito em Kotlin. Ele usa o [youtubedl-android](https://github.com/yausername/youtubedl-android), que embute yt-dlp, Python, ffmpeg e QuickJS. O ffmpeg junta o vídeo e o áudio DASH do YouTube.
- O yt-dlp se atualiza sozinho uma vez por dia. Também dá para atualizar pelo botão "Atualizar".
- O app só roda em Android 10 ou mais novo (minSdk 29) e só em celulares ARM: `arm64-v8a` e `armeabi-v7a`. Emuladores x86 não são suportados.

## Desenvolvimento
```bash
npm test            # testes do parser de URL
npm run typecheck
npm run lint
```

## Build
O app tem código nativo, então **não roda no Expo Go**. Escolha uma destas opções:

- **Local**, com Android SDK e JDK 17 instalados e o celular conectado via ADB:
  ```bash
  npx expo run:android            # debug
  npx expo run:android --variant release
  ```
- **Na nuvem**, sem precisar do SDK: rode `npx eas-cli@latest build --platform android --profile preview` e instale o APK gerado no celular.

A pasta `android/` é gerada pelo `npx expo prebuild` e fica fora do git. As configurações nativas ficam em `app.json` e `plugins/withYtdlpAndroid.js`.

## Limitações
- O app não pode ir para a Play Store. A instalação é feita direto pelo APK.
- Vídeos com restrição de idade e tweets sensíveis ou privados exigem login, o que ainda não é suportado.
- Se o vídeo só tiver 1080p em VP9/AV1, o app mantém o 1080p, e aparelhos antigos podem não conseguir reproduzir.
