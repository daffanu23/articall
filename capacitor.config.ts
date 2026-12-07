import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.articall.app',
  appName: 'Articall',
  webDir: 'out',
  backgroundColor: '#1e1e1e',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#1e1e1e',
    },
  },
};

export default config;
