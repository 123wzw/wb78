import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { traeBadgePlugin } from 'vite-plugin-trae-solo-badge';

function wgslPlugin(): Plugin {
  const wgslSuffix = '?raw';
  return {
    name: 'vite-plugin-wgsl-hmr',
    handleHotUpdate(ctx) {
      if (ctx.file.endsWith('.wgsl')) {
        ctx.server.ws.send({
          type: 'full-reload',
        });
        return [];
      }
    },
  };
}

export default defineConfig({
  build: {
    sourcemap: 'hidden',
    target: 'es2020',
  },
  assetsInclude: ['**/*.wgsl'],
  plugins: [
    react({
      babel: {
        plugins: ['react-dev-locator'],
      },
    }),
    traeBadgePlugin({
      variant: 'dark',
      position: 'bottom-right',
      prodOnly: true,
      clickable: true,
      clickUrl: 'https://www.trae.ai/solo?showJoin=1',
      autoTheme: true,
      autoThemeTarget: '#root',
    }),
    tsconfigPaths(),
    wgslPlugin(),
  ],
  server: {
    host: true,
    port: 5173,
  },
  optimizeDeps: {
    exclude: [],
  },
});
