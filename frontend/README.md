# ChronOS dashboard

The ChronOS dashboard is a React and TypeScript application built with Vite. Follow the [repository setup guide](../README.md#local-development) to start the API, worker, PostgreSQL, and Redis services.

For local frontend development:

```sh
npm ci
npm run dev
```

Vite serves the dashboard at `http://localhost:5173` and proxies API requests to `http://localhost:3000`. Run `npm run lint` and `npm run build` to check the frontend.
