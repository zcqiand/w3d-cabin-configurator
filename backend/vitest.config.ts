import { defineConfig } from 'vitest/config';

// API 逻辑（报价引擎/路由）vitest TDD；本任务尚无测试文件，
// passWithNoTests 让空跑通过，Task 2 起先红后绿。
export default defineConfig({
  test: {
    environment: 'node',
    passWithNoTests: true,
  },
});
