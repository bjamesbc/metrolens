# syntax=docker/dockerfile:1

# Build from the repo root, because the API is part of a pnpm workspace:
#   docker build -f apps/api/Dockerfile -t metrolens-api .

# The base image is pinned to an exact version and to the digest of its
# contents, so the same Dockerfile always builds on the same base. It appears
# twice, once per stage, written out in full so that Dependabot can update both.
# Keep the major version in step with .nvmrc and @types/node.

# ---- build: install everything, compile, then gather only what runs ---------
FROM node:26.15.0-bookworm-slim@sha256:4a5807762790d6e489c993634938788d597859e636be4c5219f4f3690119ba2f AS build

WORKDIR /repo

# Download dependencies using the lockfile alone. Docker reuses this layer
# until the lockfile changes, so a code-only change skips the download.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./

# Install the pnpm version named in package.json, so it is declared in one place.
# (Node stopped bundling Corepack, which used to do this, in version 25.)
RUN npm install --global "$(node --print "require('./package.json').packageManager")"
RUN pnpm fetch

# Now the source. Install links what was fetched, with no network access.
COPY . .
RUN pnpm install --frozen-lockfile --offline

# Build the API and any workspace packages it depends on.
RUN pnpm --filter "@metrolens/api..." build

# Copy the API with production dependencies only into /out, as a standalone
# folder that no longer needs the rest of the workspace.
#
# --legacy: pnpm 10's default deploy requires the whole workspace to switch to
# "injected" packages, which copies workspace packages instead of linking them
# and would make local edits to packages/core invisible until a reinstall.
RUN pnpm --filter @metrolens/api deploy --prod --legacy /out

# ---- runtime: the small image that is deployed --------------------------------
FROM node:26.15.0-bookworm-slim@sha256:4a5807762790d6e489c993634938788d597859e636be4c5219f4f3690119ba2f AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /out/package.json ./package.json
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/dist ./dist

# The commit this image was built from, reported by GET /health.
ARG GIT_COMMIT=unknown
ENV GIT_COMMIT=${GIT_COMMIT}
ENV PORT=3000
EXPOSE 3000

# Run as the unprivileged user that the Node image provides, not as root. The
# files above stay owned by root, so the running process cannot modify its own code.
USER node

# Lets Docker and Compose see whether the API is answering.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://localhost:' + process.env.PORT + '/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

# Exec form, so Node is the main process and receives SIGTERM directly.
CMD ["node", "--enable-source-maps", "dist/main.js"]
