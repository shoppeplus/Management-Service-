FROM node:22.12-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22.12-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV INVENTORY_HOST=0.0.0.0
ENV INVENTORY_PORT=3002
ENV INVENTORY_DB_PATH=/app/var/inventory.sqlite

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server

RUN mkdir -p /app/var && chown -R node:node /app/var
USER node

EXPOSE 3002

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.INVENTORY_PORT || 3002) + '/api/v1/health').then((r) => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"

CMD ["node", "--experimental-sqlite", "server/index.mjs"]
