# w3d-cabin-configurator Smart Cabin Configurator

English | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [日本語](README.ja.md)

Companion case repo for the xr-know-023 book: real-time seat/trim/ambient-light reconfiguration + linked material quoting.
Frontend: vanilla TS + Vite + Three.js (built on the book's ch1 template base). Backend: Node 22 + Fastify (all quoting/configuration logic lives in the backend).

## Port Values

- Frontend: dev vite 5807 / prod web 5314, `https://wcabin.xiangru.uk`
- Backend: dev api 8807 / prod api 5414 (`APP_PORT` env var, required, fail-fast)
- dev proxy: the vite `server.proxy` forwards `/api` to `http://127.0.0.1:8807`; the frontend only writes same-origin relative paths

## Directory Layout

```text
frontend/   vanilla TS + three scene (ch1 template) + configuration panel
backend/    Fastify API (quote engine + catalog endpoints, data-driven by backend/data/catalog.json)
```

## Common Commands

```bash
# Frontend (frontend/)
npm run dev        # vite dev server, port 5807
npm run build      # tsc && vite build
npm test           # vitest run (pure logic only; no fake tests for WebGL scenes)

# Backend (backend/)
npm run dev        # tsx watch src/server.ts (APP_PORT required)
npm run typecheck  # tsc --noEmit
npm test           # vitest run
```

## Liveness Checks

```bash
# dev (after api 8807 is up)
curl http://127.0.0.1:8807/api/health
# → {"ok":true,"mode":"configurator"}

# prod
curl https://wcabin.xiangru.uk/api/health
# → {"ok":true,"mode":"configurator"}; web liveness = https://wcabin.xiangru.uk/ returns 200
```

## Discipline

Version locking (`version-lock.json` is the in-repo source of truth, exact three segments, no `^`/`~`), npm always via npmmirror,
`APP_PORT` fail-fast with no fallback, TDD, zero pseudocode — the full iron rules are in `CLAUDE.md`.

## Configuration and Quoting (data-driven)

The catalog and quoting rules all come from `backend/data/catalog.json` (zero hardcoding in TS):

- seats: `seat-standard` / `seat-sport`; trims: `trim-fabric` / `trim-leather`; ambientLights: `ambient-single` / `ambient-rgb`
- Mutual-exclusion rule: `seat-sport × trim-fabric` (sport seats cannot be paired with fabric trim)
- Canonical quote: sport + leather + rgb = **284000 CNY** (base 258000 + options)

## Deployment (prod: tag push → dual containers)

- Deployment five-piece set: `backend/Dockerfile` + `frontend/Dockerfile` + `.github/workflows/ci.yml` + `deploy/w3d-cabin-configurator.sh` + `deploy/nginx-vps.conf.example`
- tag push (convention `v<MAJOR>.<MINOR>.<PATCH>-<YYYYMMDD>`, no `git push --tags`) → CI builds and pushes dual images
  `w3d-cabin-configurator-api` / `w3d-cabin-configurator-web` → the VPS pulls up the containers → liveness checks
- prod shape: web static container (container :80 → host 5314) + api container (`APP_PORT`=5414, single host layer 5414),
  nginx vhost `wcabin.xiangru.uk` with one domain and dual upstreams (`/` → web, `/api/` → api)
- GitHub Secrets five items: `DOCKER_USERNAME` / `DOCKER_PASSWORD` / `VPS_HOST` / `VPS_USER` / `VPS_SSH_KEY`
  (no `LLM_API_KEY` — this repo does not integrate an LLM)

## Launch Acceptance Checklist (joint debugging: dev api 8807 + vite 5807 running together)

1. Open `http://localhost:5807`: scene renders + right-side panel (three groups: seats/trim/ambient lights) + quote area showing the total (with thousands separators) and itemized lines.
2. Before clicking "Sport Seats", first switch to "Leather Trim": with fabric trim currently selected, sport seats are grayed out and unclickable (real mutual exclusion, seat-sport × trim-fabric).
3. Reconfiguration is reflected in the 3D scene immediately (seat shape/trim material/ambient light set); rapid clicking sends only the last quote request (300ms debounce).
4. After selecting "RGB Flowing Ambient Lights", a "Change Color" button appears: clicking cycles the primary color, the scene's light-strip color changes immediately, and the quote stays unchanged.
5. Kill the api process and reconfigure: the quote area shows the "Service temporarily unavailable, please try again later" error state; the page does not hang and the 3D scene remains interactive; once the api recovers, the next reconfiguration restores the quote automatically.
6. Open the page with the api not running: full-page error state + "Retry" button; once the api recovers, clicking Retry rebuilds the whole scene.
