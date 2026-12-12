# w3d-cabin-configurator 智慧艙室設定器

[English](README.md) | [简体中文](README.zh-CN.md) | 繁體中文 | [日本語](README.ja.md)

xr-know-023 書配套案例倉：座椅/內飾/氛圍燈實時換配 + 聯動物料報價。
前端 vanilla TS + Vite + Three.js（書 ch1 模板底座），後端 Node 22 + Fastify（報價/設定邏輯全在後端）。

## 值表

- 前端：dev vite 5807 / prod web 5314，`https://wcabin.xiangru.uk`
- 後端：dev api 8807 / prod api 5414（`APP_PORT` 環境變數，fail-fast 必填）
- dev 代理：vite `server.proxy` 把 `/api` 轉發到 `http://127.0.0.1:8807`，前端只寫同源相對路徑

## 目錄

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

## 探活命令

```bash
# dev（api 8807 起后）
curl http://127.0.0.1:8807/api/health
# → {"ok":true,"mode":"configurator"}

# prod
curl https://wcabin.xiangru.uk/api/health
# → {"ok":true,"mode":"configurator"}；web 探活 = https://wcabin.xiangru.uk/ 返回 200
```

## 紀律

版本鎖定（`version-lock.json` 為倉內真源，精確三段無 `^`/`~`）、npm 一律 npmmirror、
`APP_PORT` fail-fast 禁兜底、TDD、零虛擬碼——全量鐵律見 `CLAUDE.md`。

## 設定與報價（資料驅動）

目錄與報價規則全部出自 `backend/data/catalog.json`（TS 零硬編碼）：

- seats：`seat-standard` / `seat-sport`；trims：`trim-fabric` / `trim-leather`；ambientLights：`ambient-single` / `ambient-rgb`
- 互斥規則：`seat-sport × trim-fabric`（運動座椅不可配織物內飾）
- 正典報價：sport + leather + rgb = **284000 CNY**（基準 258000 + 選配）

## 部署（prod：tag push → 雙容器）

- 部署五件套：`backend/Dockerfile` + `frontend/Dockerfile` + `.github/workflows/ci.yml` + `deploy/w3d-cabin-configurator.sh` + `deploy/nginx-vps.conf.example`
- tag push（規約 `v<MAJOR>.<MINOR>.<PATCH>-<YYYYMMDD>`，禁 `git push --tags`）→ CI build & push 雙映象
  `w3d-cabin-configurator-api` / `w3d-cabin-configurator-web` → VPS 拉起容器 → 探活
- prod 形態：web 靜態容器（容器內 :80 → host 5314）+ api 容器（`APP_PORT`=5414，host 5414 單層），
  nginx vhost `wcabin.xiangru.uk` 一域雙 upstream（`/` → web，`/api/` → api）
- GitHub Secrets 五件：`DOCKER_USERNAME` / `DOCKER_PASSWORD` / `VPS_HOST` / `VPS_USER` / `VPS_SSH_KEY`
  （無 `LLM_API_KEY`——本倉不接 LLM）

## 上線驗收清單（聯調，dev api 8807 + vite 5807 同起）

1. 開啟 `http://localhost:5807`：場景渲染 + 右側面板（座椅/內飾/氛圍燈三組）+ 報價區顯總額（千分位）與明細行。
2. 點「運動座椅」前先切「真皮內飾」：當前織物內飾下運動座椅置灰不可點（真實互斥 seat-sport × trim-fabric）。
3. 換配即時反映到 3D 場景（座椅形態/內飾材質/氛圍燈組），連點多次報價區只發最後一次請求（300ms 防抖）。
4. 選「RGB 流彩氛圍燈」後出現「換色」按鈕：點選迴圈切主色調，場景燈條顏色即時變化，報價不變。
5. 殺掉 api 行程後換配：報價區顯「服務暫不可用，請稍後重試」錯誤態，頁面不掛死、3D 場景照常可操作；api 恢復後下一次換配自動恢復報價。
6. api 未起時直接開頁：全頁錯誤態 + 「重試」按鈕，api 恢復後點重試整場重建。
