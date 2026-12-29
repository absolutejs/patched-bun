#!/usr/bin/env bash
# Run from a Linux x64 host with Docker. BUN_BINARY must be the Linux candidate.
set -euo pipefail
: "${BUN_BINARY:?Set BUN_BINARY to the candidate executable}"
script=$(realpath "$(dirname "$0")/verify-services.mjs")
network=$(docker network create --internal "bun-services-$$")
pg=
cache=
cleanup() {
  if [[ -n $pg ]]; then docker rm -fv "$pg" >/dev/null; fi
  if [[ -n $cache ]]; then docker rm -fv "$cache" >/dev/null; fi
  docker network rm "$network" >/dev/null
}
trap cleanup EXIT
pg=$(docker run --rm -d --network "$network" --network-alias postgres --memory=384m \
  -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18-alpine)
cache=$(docker run --rm -d --network "$network" --network-alias redis --memory=128m \
  redis:8-alpine redis-server --save "" --appendonly no)
for ((i=0; i<60; i++)); do
  if docker exec "$pg" pg_isready -q -h 127.0.0.1 -U postgres && \
     docker exec "$cache" redis-cli ping | grep -q PONG; then
    timeout 60 docker run --rm --network "$network" --memory=512m --user "$(id -u):$(id -g)" \
      -v "$(realpath "$BUN_BINARY"):/bun:ro" -v "$script:/probe.mjs:ro" \
      -e HOME=/tmp node:22-bookworm /bun /probe.mjs --databases
    exit
  fi
  sleep 1
done
echo "Local services did not become ready" >&2
exit 1
