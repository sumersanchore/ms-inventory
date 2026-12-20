FROM node:24.24.0-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm install --global npm@12.2.1 && npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24.24.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/.next/standalone/ ./
COPY --chown=node:node ops/entrypoint.mjs ./entrypoint.mjs
USER node
EXPOSE 3000
CMD ["node", "entrypoint.mjs"]
