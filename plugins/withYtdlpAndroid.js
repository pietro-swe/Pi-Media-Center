// Android settings required by youtubedl-android (yt-dlp + Python + ffmpeg as native libs).
const { withAndroidManifest, withAppBuildGradle } = require('expo/config-plugins');

const ABIS = ['arm64-v8a', 'armeabi-v7a'];

/** The bundled python/ffmpeg binaries are executed from disk, so native libs must be extracted on install. */
function withExtractNativeLibs(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (application) {
      application.$['android:extractNativeLibs'] = 'true';
    }
    return config;
  });
}

/** Ships only phone ABIs: every bundled ABI of Python + ffmpeg adds tens of MB to the APK. */
function withAbiFilters(config) {
  return withAppBuildGradle(config, (config) => {
    const marker = '// pi-media-center: abiFilters';
    if (config.modResults.contents.includes(marker)) {
      return config;
    }
    const filters = ABIS.map((abi) => `"${abi}"`).join(', ');
    config.modResults.contents = config.modResults.contents.replace(
      /defaultConfig\s*\{/,
      (match) => `${match}\n        ${marker}\n        ndk { abiFilters ${filters} }`
    );
    return config;
  });
}

module.exports = function withYtdlpAndroid(config) {
  return withAbiFilters(withExtractNativeLibs(config));
};
