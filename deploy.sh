#!/bin/bash
set -euo pipefail
cd /opt/dimaservice
if [[ -f .deployed-sha ]]; then bash ensure-tls.sh || echo "TLS check failed"; fi
git fetch -q origin main
sha=$(git rev-parse origin/main)
[[ $sha != "$(cat .deployed-sha 2>/dev/null || true)" ]] || exit 0
status=$(curl -fsS --max-time 20 "https://api.github.com/repos/alexlobovdev/dimaservice/actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=$sha&per_page=1" | python3 -c 'import sys,json; a=json.load(sys.stdin)["workflow_runs"];print(a and a[0]["conclusion"])')
[[ $status == success ]] || exit 0
git checkout --detach "$sha"
APP_REVISION="$sha" docker compose build backend frontend renderer
docker compose up -d --no-build --wait --wait-timeout 90
curl -fSs --retry 8 --retry-all-errors --retry-delay 2 --resolve dimaservice.ru:443:127.0.0.1 https://dimaservice.ru/sitemap.xml | grep -q "<urlset"
echo "$sha" > .deployed-sha
