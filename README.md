# w3d-cabin-configurator 智能舱室配置器

简体中文 | [繁體中文](README.zh-TW.md) | [English](README.en.md) | [日本語](README.ja.md)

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

## 探活命令

```bash
# dev（api 8807 起后）
curl http://127.0.0.1:8807/api/health
# → {"ok":true,"mode":"configurator"}

# prod
curl https://wcabin.xiangru.uk/api/health
# → {"ok":true,"mode":"configurator"}；web 探活 = https://wcabin.xiangru.uk/ 返回 200
```

## 纪律

版本锁定（`version-lock.json` 为仓内真源，精确三段无 `^`/`~`）、npm 一律 npmmirror、
`APP_PORT` fail-fast 禁兜底、TDD、零伪代码——全量铁律见 `CLAUDE.md`。

## 配置与报价（数据驱动）

目录与报价规则全部出自 `backend/data/catalog.json`（TS 零硬编码）：

- seats：`seat-standard` / `seat-sport`；trims：`trim-fabric` / `trim-leather`；ambientLights：`ambient-single` / `ambient-rgb`
- 互斥规则：`seat-sport × trim-fabric`（运动座椅不可配织物内饰）
- 正典报价：sport + leather + rgb = **284000 CNY**（基准 258000 + 选配）

## 部署（prod：tag push → 双容器）

- 部署五件套：`backend/Dockerfile` + `frontend/Dockerfile` + `.github/workflows/ci.yml` + `deploy/w3d-cabin-configurator.sh` + `deploy/nginx-vps.conf.example`
- tag push（规约 `v<MAJOR>.<MINOR>.<PATCH>-<YYYYMMDD>`，禁 `git push --tags`）→ CI build & push 双镜像
  `w3d-cabin-configurator-api` / `w3d-cabin-configurator-web` → VPS 拉起容器 → 探活
- prod 形态：web 静态容器（容器内 :80 → host 5314）+ api 容器（`APP_PORT`=5414，host 5414 单层），
  nginx vhost `wcabin.xiangru.uk` 一域双 upstream（`/` → web，`/api/` → api）
- GitHub Secrets 五件：`DOCKER_USERNAME` / `DOCKER_PASSWORD` / `VPS_HOST` / `VPS_USER` / `VPS_SSH_KEY`
  （无 `LLM_API_KEY`——本仓不接 LLM）

## 上线验收清单（联调，dev api 8807 + vite 5807 同起）

1. 打开 `http://localhost:5807`：场景渲染 + 右侧面板（座椅/内饰/氛围灯三组）+ 报价区显总额（千分位）与明细行。
2. 点「运动座椅」前先切「真皮内饰」：当前织物内饰下运动座椅置灰不可点（真实互斥 seat-sport × trim-fabric）。
3. 换配即时反映到 3D 场景（座椅形态/内饰材质/氛围灯组），连点多次报价区只发最后一次请求（300ms 防抖）。
4. 选「RGB 流彩氛围灯」后出现「换色」按钮：点击循环切主色调，场景灯条颜色即时变化，报价不变。
5. 杀掉 api 进程后换配：报价区显「服务暂不可用，请稍后重试」错误态，页面不挂死、3D 场景照常可操作；api 恢复后下一次换配自动恢复报价。
6. api 未起时直接开页：全页错误态 + 「重试」按钮，api 恢复后点重试整场重建。

## 配套书籍及章节映射

> 同一案例仓后续接入其他书籍时，在此节下新增书籍小节。

### 书一《Web 3D 资产工程：Three.js × Blender 全链管线》（卷五）

- 书稿定位：xr-know-023，第 25 章正文代码块挂本仓 `source=` 锚点
- 配套版本：`v0.1.1-20261210`（registry 冻结 tag，代码以此为准）

| 章 | 章题 | 对应源文件 |
| :--- | :--- | :--- |
| 25 | 案例一 智能舱室配置器 | `backend/src/pricing/catalog.ts` + `backend/src/pricing/engine.ts` + `backend/src/routes/catalog.ts` + `backend/src/routes/quote.ts` + `frontend/src/config/quoteClient.ts` + `frontend/src/config/store.ts` + `frontend/src/scene/assetSpec.ts` + `frontend/src/scene/cabin.ts` + `frontend/src/scene/materials.ts` + `frontend/src/render/rendererFactory.ts` + `frontend/src/main.ts` + `frontend/src/ui/panel.ts` + `frontend/src/ui/priceView.ts` + `frontend/src/ui/escape.ts` + `frontend/src/style.css` |

