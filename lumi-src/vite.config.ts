import { defineConfig } from 'vite';

// GitHub Pages의 /securities-report-agent/lumi/ 하위 경로에서 열려도 모든 자산이 상대 경로로 잡힌다
export default defineConfig({
  base: './',
  envDir: false,
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 1400 },
});
