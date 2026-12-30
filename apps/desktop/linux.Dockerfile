FROM node:26-bookworm-slim AS node
FROM rust:1.99-slim-bookworm AS rust

# The app needs at least the glibc it was built with, so this stays on the oldest Ubuntu that has WebKitGTK 4.1.
FROM ubuntu:22.04 AS build
RUN apt-get update && apt-get install -y --no-install-recommends \
  build-essential ca-certificates curl file libayatana-appindicator3-dev librsvg2-dev \
  libssl-dev libwebkit2gtk-4.1-dev patchelf python3 xdg-utils
COPY --from=node /usr/local/bin/node /usr/local/bin/
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
# The app ships this Node, and its debug information is a large part of it.
RUN strip --strip-unneeded /usr/local/bin/node
COPY --from=rust /usr/local/cargo /usr/local/cargo
COPY --from=rust /usr/local/rustup /usr/local/rustup
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm
# Containers have no FUSE, which the AppImage tools would use to run themselves.
ENV RUSTUP_HOME=/usr/local/rustup PATH=/usr/local/cargo/bin:$PATH APPIMAGE_EXTRACT_AND_RUN=1 CI=true

WORKDIR /deveye
COPY . .
RUN npm install --global "$(node -p 'require("./package.json").packageManager')"
RUN --mount=type=cache,target=/pnpm-store pnpm install --frozen-lockfile --store-dir /pnpm-store
RUN pnpm -C apps/agent exec prisma generate
ARG VERSION=0.0.0
ARG SIGNED=false
RUN --mount=type=secret,id=signing-key,env=TAURI_SIGNING_PRIVATE_KEY \
  --mount=type=cache,target=/usr/local/cargo/registry \
  --mount=type=cache,target=/deveye/apps/desktop/src-tauri/target \
  rm -rf apps/desktop/src-tauri/target/release/bundle \
  && pnpm -C apps/desktop build --config "{\"version\":\"$VERSION\",\"bundle\":{\"createUpdaterArtifacts\":$SIGNED}}" \
  && mkdir /installers \
  && cp $(find apps/desktop/src-tauri/target/release/bundle -maxdepth 2 -type f -regex '.*\.\(deb\|rpm\|AppImage\)\(\.sig\)?') /installers

FROM scratch
COPY --from=build /installers /
