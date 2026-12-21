#!/usr/bin/env bash
# Build locally and deploy to the EC2 server as a new release (instant switch, easy rollback).
# The release holds client/ (static, served by nginx) and server/ (Node, run by systemd "realestate").
# DDF_* values from your local .env are copied to /var/www/realestate/shared/.env on the server.
#
#   DEPLOY_HOST=1.2.3.4 DEPLOY_USER=ubuntu DEPLOY_KEY=~/.ssh/your-key.pem ./deploy/deploy.sh
#
# Optional:
#   SITE_URL=https://www.yourdomain.com   (default: http://$DEPLOY_HOST), used for canonicals and sitemap
#   KEEP_RELEASES=5
#   ./deploy/deploy.sh --rollback          (switch back to the previous release)
set -euo pipefail

: "${DEPLOY_HOST:?Set DEPLOY_HOST (server IP or hostname)}"
DEPLOY_USER="${DEPLOY_USER:-ubuntu}"
DEPLOY_KEY="${DEPLOY_KEY:-}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"
export SITE_URL="${SITE_URL:-http://$DEPLOY_HOST}"
BASE=/var/www/realestate

DEPLOY_PORT="${DEPLOY_PORT:-22}"
SSH_OPTS=(-o StrictHostKeyChecking=accept-new -o Port="$DEPLOY_PORT")
[[ -n "$DEPLOY_KEY" ]] && SSH_OPTS+=(-i "$DEPLOY_KEY")
# Extra ssh options, e.g. DEPLOY_SSH_OPTS="-o ProxyJump=bastion"
# shellcheck disable=SC2206
[[ -n "${DEPLOY_SSH_OPTS:-}" ]] && SSH_OPTS+=($DEPLOY_SSH_OPTS)
TARGET="$DEPLOY_USER@$DEPLOY_HOST"

if [[ "${1:-}" == "--rollback" ]]; then
  ssh "${SSH_OPTS[@]}" "$TARGET" "set -e; cd $BASE/releases
    cur=\$(basename \"\$(readlink -f $BASE/current)\")
    prev=\$(ls -1 | grep -v '^initial$' | sort | grep -B1 -x \"\$cur\" | head -1)
    [[ -n \"\$prev\" && \"\$prev\" != \"\$cur\" ]] || { echo 'No previous release'; exit 1; }
    ln -sfn $BASE/releases/\$prev $BASE/current.tmp && mv -Tf $BASE/current.tmp $BASE/current
    sudo systemctl restart realestate
    echo \"✓ Rolled back to \$prev\""
  exit 0
fi

cd "$(dirname "$0")/.."

if grep -q '^PUBLIC_SLACK_WEBHOOK_URL=' .env 2>/dev/null; then
  echo "✗ .env still has PUBLIC_SLACK_WEBHOOK_URL. Rename it to SLACK_WEBHOOK_URL (it's server-only now)."; exit 1
fi
if ! grep -q '^SLACK_WEBHOOK_URL=.\+' .env 2>/dev/null; then
  echo "⚠  SLACK_WEBHOOK_URL is not set in .env; the server keeps its existing value (lead forms fail if it has none)."
fi

if ! grep -q '^DDF_CLIENT_ID=.\+' .env 2>/dev/null; then
  echo "⚠  DDF_CLIENT_ID is not set in .env; the server keeps its existing DDF credentials (listings show 'coming soon' if it has none)."
fi

node -e 'const [a,b,c]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&(b>23||(b===23&&c>=4)))?0:1)' \
  || { echo "✗ Node $(node -v) is too old for Astro 7 (need >= 22.23.4). Try: nvm use 24"; exit 1; }

echo "→ Building for $SITE_URL"
npm run build

RELEASE=$(date -u +%Y%m%d%H%M%S)
echo "→ Uploading release $RELEASE to $TARGET"
ssh "${SSH_OPTS[@]}" "$TARGET" "mkdir -p $BASE/releases/$RELEASE"
# --link-dest hard-links unchanged files from the current release (fast, space-efficient)
rsync -az --delete -e "ssh ${SSH_OPTS[*]}" \
  --link-dest="$BASE/current/" \
  dist/ package.json package-lock.json "$TARGET:$BASE/releases/$RELEASE/"

# Server-side secrets: copy DDF_* and SLACK_WEBHOOK_URL from the local .env (never part of the build output).
# Keys that aren't set locally keep their current value on the server.
SECRETS=$(grep -E '^(DDF_[A-Z_]+|SLACK_WEBHOOK_URL)=.+' .env 2>/dev/null || true)
if [[ -n "$SECRETS" ]]; then
  echo "→ Updating server secrets ($(echo "$SECRETS" | cut -d= -f1 | paste -sd, -))"
  printf '%s\n' "$SECRETS" | ssh "${SSH_OPTS[@]}" "$TARGET" "set -e; umask 077; mkdir -p $BASE/shared; touch $BASE/shared/.env
    new=\$(cat)
    keys=\$(printf '%s\n' \"\$new\" | cut -d= -f1 | paste -sd'|' -)
    { grep -vE \"^(\$keys)=\" $BASE/shared/.env || true; printf '%s\n' \"\$new\"; } > $BASE/shared/.env.tmp
    mv $BASE/shared/.env.tmp $BASE/shared/.env"
fi

echo "→ Installing runtime dependencies"
ssh "${SSH_OPTS[@]}" "$TARGET" "set -e; cd $BASE/releases/$RELEASE
  # Reuse node_modules from the live release when the lockfile hasn't changed (hard links: fast, no extra space).
  if [[ -d $BASE/current/node_modules ]] && cmp -s package-lock.json $BASE/current/package-lock.json; then
    cp -al $BASE/current/node_modules node_modules
  else
    npm ci --omit=dev --no-audit --no-fund --loglevel=error
  fi"

echo "→ Activating release"
ssh "${SSH_OPTS[@]}" "$TARGET" "set -e
  chmod -R a+rX $BASE/releases/$RELEASE
  prev=\$(readlink -f $BASE/current)
  ln -sfn $BASE/releases/$RELEASE $BASE/current.tmp && mv -Tf $BASE/current.tmp $BASE/current
  sudo systemctl restart realestate
  # Health check: the Node server must answer before we call it done; otherwise roll back.
  for i in \$(seq 1 20); do
    code=\$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4321/search || true)
    [[ \$code == 200 ]] && break
    sleep 1
  done
  if [[ \$code != 200 ]]; then
    echo \"✗ Node server did not come up (HTTP \$code). Rolling back.\"
    sudo journalctl -u realestate -n 30 --no-pager || true
    ln -sfn \$prev $BASE/current.tmp && mv -Tf $BASE/current.tmp $BASE/current
    sudo systemctl restart realestate
    exit 1
  fi
  sudo systemctl reload nginx
  cd $BASE/releases && ls -1 | grep -v '^initial$' | sort | head -n -$KEEP_RELEASES | xargs -r rm -rf
  rm -rf $BASE/releases/initial"

echo "✓ Deployed: $SITE_URL"
