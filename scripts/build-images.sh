#!/usr/bin/env bash
set -euo pipefail
if [[ $# != 0 && ( $# != 2 || $1 != --export-tar || -z ${2:-} ) ]]; then
  echo "Usage: $0 [--export-tar <dir>]" >&2
  exit 2
fi
root=$(cd "$(dirname "$0")/.." && pwd)
if docker compose version >/dev/null 2>&1; then
  compose=(docker compose)
else
  compose=(docker-compose)
fi
"${compose[@]}" -f "$root/docker-compose.build.yml" build
if [[ $# == 2 ]]; then
  mkdir -p "$2"
  for service in core-java gateway-go web-nginx; do
    archive="$2/upself-$service-1.0.0.tar.gz"
    docker save "upself/$service:1.0.0" | gzip > "$archive.part"
    mv "$archive.part" "$archive"
  done
fi
