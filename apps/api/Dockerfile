## Multi-stage Dockerfile for apps/api
# Build context MUST be the repo root so workspace packages resolve.
ARG NODE_VERSION=22-alpine

# ---------- deps ----------
FROM node:${NODE_VERSION} AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY pnpm-workspace.yaml pnpm-lock.yaml* package.json .npmrc ./
COPY apps/api/package.json apps/api/
COPY packages/config/package.json packages/config/
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
COPY packages/plugin-sdk/package.json packages/plugin-sdk/
COPY packages/ui/package.json packages/ui/
RUN pnpm install --frozen-lockfile

# ---------- build ----------
FROM deps AS build
COPY . .
RUN pnpm --filter=@discord-manager/api... build

# ---------- runtime ----------
FROM node:${NODE_VERSION} AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate \
    && addgroup -S app && adduser -S app -G app

COPY --from=build /repo/pnpm-workspace.yaml /repo/pnpm-lock.yaml* /repo/package.json /repo/.npmrc ./
COPY --from=build /repo/packages ./packages
COPY --from=build /repo/apps/api ./apps/api
RUN pnpm install --prod --frozen-lockfile && pnpm store prune

USER app
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
