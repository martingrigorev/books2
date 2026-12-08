FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci || npm install; else npm install; fi

COPY . .

# Use prebuilt dist if present (skips vite/rolldown build on NAS CPU).
# If not present, build with npm run build.
RUN if [ -f dist/index.html ]; then \
      echo "Prebuilt dist assets found, skipping vite build"; \
    else \
      npm run build; \
    fi

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3025 \
    BOOKS_DATA_DIR=/book \
    PUID=1026 \
    PGID=100 \
    TZ=Europe/Moscow

RUN apk add --no-cache su-exec tzdata 2>/dev/null || true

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
    mkdir -p /book/files && \
    chmod -R a+rX /app

VOLUME ["/book"]

EXPOSE 3025

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3025) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "--experimental-strip-types", "server.ts"]
