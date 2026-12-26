# syntax=docker/dockerfile:1
# This game's API image: uma-server, and the game's name in game.env. Build it from the repo's root:
#   docker build -f apps/api/Dockerfile --secret id=packages,env=NODE_AUTH_TOKEN -t api .
# The token only has to read GitHub Packages. It's a build secret, so it never lands in a layer.
ARG NODE_IMAGE=mirror.gcr.io/library/node:22-slim

FROM ${NODE_IMAGE} AS installed
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
RUN --mount=type=secret,id=packages,env=NODE_AUTH_TOKEN CI=true pnpm install --prod --frozen-lockfile --filter ./apps/api
COPY apps/api/game.env apps/api/
COPY apps/api/src apps/api/src

FROM ${NODE_IMAGE}
ENV NODE_ENV=production PORT=8080
COPY --from=installed /repo /repo
WORKDIR /repo/apps/api
USER node
EXPOSE 8080
# Node runs the TypeScript itself, so there's nothing to build.
CMD ["node", "--env-file=game.env", "src/main.ts"]
