import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.articall.app',
  appName: 'Articall',
  webDir: 'out',
  backgroundColor: '#1e1e1e',
  server: {
    url: 'https://articall-silk.vercel.app',
    androidScheme: 'https',
    cleartext: false,
    errorPath: 'offline.html',
    allowNavigation: ['articall-silk.vercel.app', '*.vercel.app'],
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#1e1e1e',
    },
  },
};

export default config;
