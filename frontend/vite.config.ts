import { defineConfig } from 'vite';

// ch1 模板最小配置 + 本仓两处显式值：
// dev 端口固定 5807；/api 同源相对路径转发到本地 Fastify（8807），
// 前端代码因此不感知后端地址，无 VITE_* 烘焙环节。
export default defineConfig({
  server: {
    port: 5807,
    proxy: {
      '/api': 'http://127.0.0.1:8807',
    },
  },
});
