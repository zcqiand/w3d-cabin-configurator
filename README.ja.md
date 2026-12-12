# w3d-cabin-configurator スマートキャビン コンフィギュレータ

[English](README.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | 日本語

xr-know-023 書籍付属のケースリポジトリ：シート／内装／アンビエントライトのリアルタイム換装＋連動する部材見積り。
フロントエンドは vanilla TS + Vite + Three.js（書籍 ch1 のテンプレート土台）、バックエンドは Node 22 + Fastify（見積り・設定ロジックはすべてバックエンド側）。

## ポート値一覧

- フロントエンド：dev vite 5807／prod web 5314、`https://wcabin.xiangru.uk`
- バックエンド：dev api 8807／prod api 5414（`APP_PORT` 環境変数、必須・fail-fast）
- dev プロキシ：vite の `server.proxy` が `/api` を `http://127.0.0.1:8807` に転送。フロントエンドは同源相対パスのみを書く

## ディレクトリ構成

```text
frontend/   vanilla TS + three シーン（ch1 テンプレート）+ 設定パネル
backend/    Fastify API（見積りエンジン + catalog エンドポイント。backend/data/catalog.json でデータ駆動）
```

## よく使うコマンド

```bash
# フロントエンド（frontend/）
npm run dev        # vite dev server、ポート 5807
npm run build      # tsc && vite build
npm test           # vitest run（純粋ロジックのみテスト。WebGL シーンの偽テストは書かない）

# バックエンド（backend/）
npm run dev        # tsx watch src/server.ts（APP_PORT 必須）
npm run typecheck  # tsc --noEmit
npm test           # vitest run
```

## 存活確認コマンド

```bash
# dev（api 8807 起動後）
curl http://127.0.0.1:8807/api/health
# → {"ok":true,"mode":"configurator"}

# prod
curl https://wcabin.xiangru.uk/api/health
# → {"ok":true,"mode":"configurator"}。web の存活確認 = https://wcabin.xiangru.uk/ が 200 を返す
```

## 規律

バージョン固定（`version-lock.json` がリポジトリ内の真の情報源。正確な 3 段で `^`/`~` なし）、npm は常に npmmirror、
`APP_PORT` は fail-fast でフォールバック禁止、TDD、疑似コードゼロ — 全量の鉄律は `CLAUDE.md` 参照。

## 設定と見積り（データ駆動）

カタログと見積りルールはすべて `backend/data/catalog.json` 由来（TS 側はハードコードゼロ）：

- seats：`seat-standard` / `seat-sport`。trims：`trim-fabric` / `trim-leather`。ambientLights：`ambient-single` / `ambient-rgb`
- 排他ルール：`seat-sport × trim-fabric`（スポーツシートはファブリック内装と組み合わせ不可）
- 正規の見積り：sport + leather + rgb = **284000 CNY**（ベース 258000 + オプション）

## デプロイ（prod：tag push → 2 コンテナ）

- デプロイ 5 点セット：`backend/Dockerfile` + `frontend/Dockerfile` + `.github/workflows/ci.yml` + `deploy/w3d-cabin-configurator.sh` + `deploy/nginx-vps.conf.example`
- tag push（規約 `v<MAJOR>.<MINOR>.<PATCH>-<YYYYMMDD>`、`git push --tags` 禁止）→ CI が 2 イメージを build & push
  `w3d-cabin-configurator-api` / `w3d-cabin-configurator-web` → VPS がコンテナを起動 → 存活確認
- prod 形態：web 静的コンテナ（コンテナ内 :80 → ホスト 5314）+ api コンテナ（`APP_PORT`=5414、ホストは 5414 の 1 層）。
  nginx vhost `wcabin.xiangru.uk` は 1 ドメインでデュアル upstream（`/` → web、`/api/` → api）
- GitHub Secrets 5 点：`DOCKER_USERNAME` / `DOCKER_PASSWORD` / `VPS_HOST` / `VPS_USER` / `VPS_SSH_KEY`
  （`LLM_API_KEY` なし — 本リポジトリは LLM を利用しない）

## 公開受け入れチェックリスト（結合試験。dev api 8807 + vite 5807 を同時起動）

1. `http://localhost:5807` を開く：シーン描画 + 右側パネル（シート／内装／アンビエントライトの 3 グループ）+ 見積り領域に合計（桁区切り）と明細行を表示。
2. 「スポーツシート」を押す前に「レザー内装」へ切替：現在ファブリック内装の状態ではスポーツシートがグレーアウトして押せない
   （実在の排他 seat-sport × trim-fabric）。
3. 換装は 3D シーンへ即時反映（シート形状／内装マテリアル／アンビエントライト）。見積り領域の連打では最後の 1 リクエストのみ送信（300ms デバウンス）。
4. 「RGB 流彩アンビエントライト」選択後に「色変更」ボタンが出現：クリックでベースカラーを順に切替、シーンのライトストリップ色が即時変化し、見積りは不変。
5. api プロセスを kill してから換装：見積り領域に「サービスが一時的に利用できません。後でお試しください」のエラー状態を表示。
   ページは固まらず 3D シーンも通常どおり操作可能。api 回復後の次の換装で見積りが自動復帰。
6. api 未起動のままページを開く：全ページのエラー状態 + 「再試行」ボタン。api 回復後に再試行を押すとシーン全体を再構築。
