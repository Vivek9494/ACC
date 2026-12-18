import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiProxyTarget = env.API_PROXY_TARGET || 'http://localhost:3001';
  const isDevServer = command === 'serve';

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        // Pre-bundled workspace dist is CJS; in dev point package roots at src.
        // Exact-match regexes so `@acc/theme/…` is not resolved as `index.ts/…`.
        ...(isDevServer
          ? ([
              {
                find: /^@acc\/types$/,
                replacement: fileURLToPath(
                  new URL('../../packages/types/src/index.ts', import.meta.url),
                ),
              },
              {
                find: /^@acc\/theme$/,
                replacement: fileURLToPath(
                  new URL('../../packages/theme/src/index.ts', import.meta.url),
                ),
              },
              {
                find: /^@acc\/api-client$/,
                replacement: fileURLToPath(
                  new URL('../../packages/api-client/src/index.ts', import.meta.url),
                ),
              },
            ] as const)
          : []),
      ],
    },
    // Workspace packages ship CommonJS (dist) — production build converts via commonjsOptions.
    build: {
      commonjsOptions: {
        include: [/packages[\\/]types/, /packages[\\/]theme/, /packages[\\/]api-client/, /node_modules/],
      },
    },
    server: {
      port: 5180,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
      },
    },
    test: {
      environment: 'node',
    },
  };
});
