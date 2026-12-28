import type { CapacitorConfig } from '@capacitor/cli';

// 아이폰 앱. 화면·문장은 앱에 넣고(npm run build:ios), 음성만 audio.langshorts.com에서 받아요.
// 주소가 capacitor://localhost라서 사이트(langshorts.com)의 기록과는 따로예요.
const config: CapacitorConfig = {
  appId: 'com.langshorts.app',
  appName: 'Langshorts',
  webDir: 'dist-ios',
};

export default config;
