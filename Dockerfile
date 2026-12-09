FROM node:22-alpine AS builder
WORKDIR /app

COPY . .

# Use prebuilt dist if present (fast, skips vite/rolldown build on NAS CPU).
# If dist is missing (e.g. fresh git checkout), install deps with Alpine optional fallback, build, and prune devDeps.
RUN set -e; \
  if [ -f dist/index.html ]; then \
    echo "Prebuilt dist assets found, installing dependencies..."; \
    npm ci --omit=dev --no-audit --no-fund || npm install --omit=dev --no-audit --no-fund; \
  else \
    echo "dist not found, building frontend assets..."; \
    if ! (npm ci --no-audit --no-fund && npm run build); then \
      echo "Retrying with clean install and optional native/WASM bindings for Alpine..."; \
      rm -rf node_modules package-lock.json && \
      npm install --include=optional --no-audit --no-fund && \
      (npm run build || (npm install --no-save @rolldown/binding-wasm32-wasi --no-audit --no-fund && npm run build)); \
    fi; \
    npm prune --omit=dev --no-audit --no-fund || true; \
  fi

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3026 \
    BOOKS_DATA_DIR=/book \
    PUID=1026 \
    PGID=100 \
    TZ=Europe/Moscow

RUN apk add --no-cache su-exec tzdata libwebp-tools 2>/dev/null || \
    apk add --no-cache su-exec tzdata 2>/dev/null || true

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY --from=builder /app/server ./server
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/src/assets ./src/assets
COPY --from=builder /app/src/types.ts ./src/types.ts
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh && \
    chmod +x /usr/local/bin/docker-entrypoint.sh && \
    mkdir -p /book/files /book/covers/books /book/covers/collections && \
    chmod -R a+rX /app

VOLUME ["/book"]

EXPOSE 3026

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3026) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "--experimental-strip-types", "server.ts"]
