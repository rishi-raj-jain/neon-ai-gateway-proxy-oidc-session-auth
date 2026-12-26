import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  aiGateway: true,
  auth: true,
  functions: {
    proxy: {
      name: 'AI Gateway proxy',
      source: './src/index.ts',
      env: {
        CORS_ORIGINS: { value: 'http://localhost:5173', required: true, type: 'config' },
      },
    },
  },
});
