# UPSELF · 独自成长

`upself-server` is a three-image stack for the UPSELF self-improvement portal.

## Architecture

- `web-nginx` serves the supplied Douyin-style immersive portal and proxies `/api/` and `/healthz` to the Go gateway.
- `gateway-go` handles request IDs, CORS, IP token-bucket limiting, subscription authorization, creator feed aggregation, weather lookup, URL parsing, interaction counters, and reverse proxying.
- `core-java` owns PostgreSQL-backed profiles, wardrobe, metabolic planning, skincare, courses, check-ins, monthly drafts, PRO menus, and token lifecycle. Redis is an optional authorization and counter cache.

The frontend keeps its existing offline-first local state. `api-client.js` probes the gateway and enables API operations when the stack is reachable.

## Build images

```bash
./scripts/build-images.sh
./scripts/build-images.sh --export-tar ./dist
```

The first command builds `upself/core-java:1.0.0`, `upself/gateway-go:1.0.0`, and `upself/web-nginx:1.0.0` from `docker-compose.build.yml`. The second also writes compressed offline image archives.

## Integration

Use the companion `upself-setup` compose environment to provide PostgreSQL, Redis, the three image names above, and `UPSELF_ADMIN_KEY` for admin routes. Set `SPRING_DATASOURCE_*`, `REDIS_HOST`, and `CORE_JAVA_URL` through environment variables. No credentials are committed here.

## API highlights

- `GET /healthz`, `GET /api/v1/feed/recommend`, `GET /api/v1/weather`
- `POST /api/v1/crawler/parse-creator`, `POST /api/v1/interact/action`
- `GET|PUT /api/v1/core/profile`, wardrobe, OOTD, skincare, fitness-diet
- `GET|POST /api/v1/core/courses`, course generation, check-ins, media drafts and publish links
- `GET|POST|DELETE /api/v1/core/custom-menus`
- `GET /api/v1/admin/tokens`, issue and revoke, plus `POST /api/v1/core/tokens/redeem`

Protected requests use `X-Upself-Token` or `Authorization: Bearer ...`. Admin routes additionally require `X-Admin-Key`.
