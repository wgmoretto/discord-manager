## Multi-stage Dockerfile for apps/runtime (Discord gateway worker)
# Build context MUST be the repo root.
ARG NODE_VERSION=22-alpine

FROM node:${NODE_VERSION} AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY pnpm-workspace.yaml pnpm-lock.yaml* package.json .npmrc ./
COPY apps/runtime/package.json apps/runtime/
COPY packages/config/package.json packages/config/
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
COPY packages/plugin-sdk/package.json packages/plugin-sdk/
COPY packages/ui/package.json packages/ui/
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
RUN pnpm --filter=@discord-manager/runtime... build

FROM node:${NODE_VERSION} AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate \
    && addgroup -S app && adduser -S app -G app

COPY --from=build /repo/pnpm-workspace.yaml /repo/pnpm-lock.yaml* /repo/package.json /repo/.npmrc ./
COPY --from=build /repo/packages ./packages
COPY --from=build /repo/apps/runtime ./apps/runtime
RUN pnpm install --prod --frozen-lockfile && pnpm store prune

USER app
CMD ["node", "apps/runtime/dist/main.js"]
