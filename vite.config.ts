import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const dataProvider =
    env.VITE_DATA_PROVIDER || (command === 'serve' || mode === 'demo' ? 'mock' : 'firebase');

  // SYS-CON-007 & WEB-FR-030: Production builds MUST refuse mock mode
  if (command === 'build' && mode === 'production' && dataProvider === 'mock') {
    throw new Error(
      '[SECURITY] Production build refused because VITE_DATA_PROVIDER=mock. ' +
        'Use `npm run build:demo` to produce an explicitly labeled demo artifact.'
    );
  }

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@contracts': path.resolve(__dirname, 'contracts'),
      },
    },
    define: {
      __APP_VERSION__: JSON.stringify('V0.3.1-dev'),
      __BUILD_MODE__: JSON.stringify(mode),
    },
    server: {
      port: 5173,
      strictPort: false,
    },
  };
});
