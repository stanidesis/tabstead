#!/bin/sh
# Builds the sync server image for amd64 + arm64 and pushes it to Docker Hub
# as stanleybogode/tabstead:<version from package.json> and :latest.
# Same result as the GitHub workflow; use it when Actions isn't available.
# Needs `docker login` first (or DOCKER_CONFIG pointing at a logged-in config).
set -eu
cd "$(dirname "$0")/.."
IMAGE="${IMAGE:-docker.io/stanleybogode/tabstead}"
VERSION="$(node -p "require('./package.json').version")"
npm test
docker buildx build server \
  --platform linux/amd64,linux/arm64 \
  --tag "$IMAGE:$VERSION" --tag "$IMAGE:latest" \
  --push
echo
echo "Published $IMAGE:$VERSION"
docker buildx imagetools inspect "$IMAGE:$VERSION" | sed -n '1,4p'
