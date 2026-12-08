# Changelog

本仓所有显著变更记录于此。
格式遵 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)；版本号遵 semver
`v<MAJOR>.<MINOR>.<PATCH>-<YYYYMMDD>`（tag 规约见 `CLAUDE.md`）。

## [Unreleased]

### Fixed

- **终审修复波**：启动失败（WebGL 被禁/catalog 派生异常）不再未处理 rejection 静默白屏——`bootOnce` 全程收口走 `showFatalError`；catalog 测试桩迁出生产源（`src/test-helpers/catalogFixture.ts`，纠正两处失实注释）；冲突判定收敛 `ConfigStore.canSelect`（删面板重复实现）；`escapeHtml` 去重（新 `ui/escape.ts`）；报价区死类 `price-view` 清理；未映射错误码兜底中文话术；backend `tsc --noEmit` 补纳 `test/`。

## [v0.1.0-20261208] — 2026-12-08

xr-know-023 书配套案例仓首批交付：智能舱室配置器（座椅/内饰/氛围灯实时换配 + 联动物料报价）。

### Added

- **脚手架**：frontend（vanilla TS + Vite + Three.js，ch1 模板底座）+ backend（Node 22 + Fastify）双包结构；`version-lock.json` 仓内版本真源（three@0.187.0 / typescript@7.0.2 / vite@8.4.1 精确三段）。
- **API**（TDD，vitest 先红后绿）：
  - `GET /api/health` → `{"ok":true,"mode":"configurator"}`（家族探活契约）
  - `GET /api/catalog` → 目录文档（分组 + 互斥规则 + 基准价）
  - `POST /api/quote` → 报价结果；错误码→HTTP 状态映射集中路由层（UNKNOWN_OPTION→400 / INCOMPATIBLE→409）
- **报价引擎**：数据驱动，目录/互斥/价格全部出自 `backend/data/catalog.json`（启动自检，TS 零硬编码）；正典报价 sport+leather+rgb = 284000 CNY。
- **3D 场景**：参数化舱室资产模块（座椅形态/内饰材质/氛围灯组）+ 渲染器工厂接缝 `rendererFactory.ts`（全仓唯一 `new THREE.WebGLRenderer` 处，ch22 WebGPU 双轨回填只动该文件）。
- **前端交互**：配置状态机 + 报价客户端（断链归一 QuoteError）+ 配置面板 + 报价区（300ms 防抖合并请求、错误态可恢复、RGB 换色不重报价）。
- **部署链**：双容器部署五件套（`backend/Dockerfile` + `frontend/Dockerfile` + `.github/workflows/ci.yml` + `deploy/w3d-cabin-configurator.sh` + `deploy/nginx-vps.conf.example`）；tag push → 双镜像 `w3d-cabin-configurator-{api,web}` → `https://wcabin.xiangru.uk`（web 5314 / api 5414）；GitHub Secrets 五件（无 `LLM_API_KEY`）。
- **文档**：`CLAUDE.md` 铁律、`README.md` 值表/常用命令/探活/上线验收清单、本文件。
