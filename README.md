# w3d-cabin-configurator 智能舱室配置器

xr-know-023 书配套案例仓：座椅/内饰/氛围灯实时换配 + 联动物料报价。
前端 vanilla TS + Vite + Three.js（书 ch1 模板底座），后端 Node 22 + Fastify（报价/配置逻辑全在后端）。

## 值表

- 前端：dev vite 5807 / prod web 5314，`https://wcabin.xiangru.uk`
- 后端：dev api 8807 / prod api 5414（`APP_PORT` 环境变量，fail-fast 必填）
- dev 代理：vite `server.proxy` 把 `/api` 转发到 `http://127.0.0.1:8807`，前端只写同源相对路径

## 目录

```text
frontend/   vanilla TS + three 场景（ch1 模板）+ 配置面板
backend/    Fastify API（报价引擎 + catalog 端点，数据驱动 backend/data/catalog.json）
```

## 常用命令

```bash
# 前端（frontend/）
npm run dev        # vite dev server，端口 5807
npm run build      # tsc && vite build
npm test           # vitest run（只测纯逻辑，WebGL 场景不写假测试）

# 后端（backend/）
npm run dev        # tsx watch src/server.ts（APP_PORT 必填）
npm run typecheck  # tsc --noEmit
npm test           # vitest run
```

## 纪律

版本锁定（`version-lock.json` 为仓内真源，精确三段无 `^`/`~`）、npm 一律 npmmirror、
`APP_PORT` fail-fast 禁兜底、TDD、零伪代码——细则见 `CLAUDE.md`（Task 9 收口全量铁律与上线验收清单）。
