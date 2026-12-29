## ⚡ Overview

[**Krawly**](https://krawly.dev) crawls any website and draws it as a live map, with one ring per click from your start page. Start from an address like `example.com/docs` to crawl just that section. Broken links and redirects stand out right away, and a report lists every page with its status, response time and depth.

## 🔭 Architecture

```
┌───────────────────────────────────────────────┐
│                    Browser                    │
│                                               │
│  ┌───────────┐  ┌─────────┐  ┌─────────────┐  │
│  │ React UI  │←→│ Zustand │←→│Crawl Engine │  │
│  │(Tailwind) │  │  Store  │  │ (Queue +    │  │
│  └─────┬─────┘  └─────────┘  │  Parser)    │  │
│        │                     └──────┬──────┘  │
│  ┌─────┴─────┐                      │         │
│  │  Radial   │                      │         │
│  │  layout + │                      │         │
│  │  Canvas   │                      │         │
│  └───────────┘                      │         │
└─────────────────────────────────────┼─────────┘
                                      │ fetch
                             ┌────────┴────────┐
                             │  Express Proxy  │
                             │  /fetch  /head  │
                             └────────┬────────┘
                                      │
                                 Target Site
```

## 🚀 Stack

#### Client

- React 19 (TS)
- Tailwind CSS v4
- HTML5 Canvas
- Zustand

#### Server

- Express (TS)

## 🛠️ Local Setup

#### 1. Clone the repository

```bash
git clone https://github.com/wu-wilson/krawly.git
cd krawly
```

#### 2. Launch the app

```bash
./launch.sh
```

The script installs dependencies the first time you run it, then starts the proxy server on port `3001` and the client on `http://localhost:5173`.

> Requires Node.js 26.

## ☁️ Deployment

Krawly runs on [Railway](https://railway.app) as two services, a static build of the client and the proxy server, both defined in `.railway/railway.ts`. [Cloudflare](https://www.cloudflare.com) handles the DNS.

## ⚙️ Configuration

Every variable has a working default, so `./launch.sh` runs on a fresh clone with no env files. You only need to set one to change its default.

- **Local dev:** create `client/.env` or `server/.env` (both gitignored).
- **Production (Railway):** set variables in each service's **Variables** tab.

#### Client (`client/`)

| Variable         | Default                 | Description                                                                                                                                   |
| ---------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_PROXY_URL` | `http://localhost:3001` | URL of the proxy server. Vite bakes it in at build time, so changing it means rebuilding. In production, it must point at the deployed proxy. |

#### Server (`server/`)

| Variable                | Default   | Description                                                                                                                                                        |
| ----------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PORT`                  | `3001`    | Port the proxy listens on. Railway sets this itself, so you rarely need to in production. If you change it locally, update the client's `VITE_PROXY_URL` to match. |
| `REQUEST_TIMEOUT_MS`    | `10000`   | Time limit for one proxied request in milliseconds, including every redirect. The client has the same value in `engine/limits.ts`, so keep the two in sync.        |
| `REPLY_TIMEOUT_MS`      | `14000`   | Time limit for a whole request in milliseconds, until its reply is sent. The client gives up 2 seconds after `REQUEST_TIMEOUT_MS`, so keep this longer than that.  |
| `MAX_BODY_SIZE_BYTES`   | `2097152` | Largest response body accepted from a target site, in bytes (2 MB). Anything longer is cut off.                                                                    |
| `RATE_LIMIT_PER_MINUTE` | `1000`    | Requests allowed per IP per minute, counting an IPv6 client by its /56. Any more get a `429`.                                                                      |
| `MAX_IN_FLIGHT_PER_IP`  | `24`      | Proxy requests one IP can have open at once, counting an IPv6 client by its /56. Any more get a `429`.                                                             |
| `ALLOWED_ORIGINS`       | `*`       | Comma-separated list of allowed CORS origins. Set to `https://krawly.dev` in production (`www.krawly.dev` forwards to it).                                         |
