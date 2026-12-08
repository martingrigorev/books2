FROM node:22-bookworm-slim AS builder
WORKDIR /app

# Install dependencies using glibc to match native rolldown and tailwind oxide binaries
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci || npm install; else npm install; fi

COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3025 \
    BOOKS_DATA_DIR=/book \
    PUID=1026 \
    PGID=100 \
    TZ=Europe/Moscow

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY --from=builder /app/server ./server
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/src/assets ./src/assets
COPY --from=builder /app/src/types.ts ./src/types.ts
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Normalize CRLF line endings, set executable permissions, and prepare directories
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh && \
    chmod +x /usr/local/bin/docker-entrypoint.sh && \
    mkdir -p /book/files && \
    chmod -R a+rX /app

VOLUME ["/book"]

EXPOSE 3025

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3025) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["./node_modules/.bin/tsx", "server.ts"]
