# Project checks

- Public UI is plain JavaScript/CSS in `frontend/public`; `frontend/render.mjs` renders catalog pages on port 8080 using `CATALOG` as the API URL.
- API slots use `YYYY-MM-DD HH:mm` in Tyumen time (UTC+5), not the browser timezone. Availability already accounts for service duration.
- Syntax: `node --check frontend/public/app.js`.
- Browser regressions: `cd frontend && npm ci && npx playwright install chromium && npm test`. To use installed Google Chrome locally, run `CHROME_CHANNEL=chrome npm test`.
- Browser tests serve their own static fixture, mock API responses and do not write to the real database.
- API/catalog integration: `node test.mjs` expects an isolated migrated API on 127.0.0.1:8097 with ADMIN_KEY=test and renderer on 127.0.0.1:8080. The test creates accounts and bookings; never point it at production. See `.github/workflows/ci.yml` for database/server setup.
