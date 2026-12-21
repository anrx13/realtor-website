#!/usr/bin/env bash
# One-time server setup for Ubuntu/Debian (apt) or Amazon Linux (dnf).
# Run from your machine:
#   DEPLOY_HOST=1.2.3.4 DEPLOY_USER=ubuntu DEPLOY_KEY=~/.ssh/your-key.pem ./deploy/setup-server.sh
set -euo pipefail

: "${DEPLOY_HOST:?Set DEPLOY_HOST (server IP or hostname)}"
DEPLOY_USER="${DEPLOY_USER:-ubuntu}"
DEPLOY_KEY="${DEPLOY_KEY:-}"
DEPLOY_PORT="${DEPLOY_PORT:-22}"
SSH_OPTS=(-o StrictHostKeyChecking=accept-new -o Port="$DEPLOY_PORT")
[[ -n "$DEPLOY_KEY" ]] && SSH_OPTS+=(-i "$DEPLOY_KEY")
# Extra ssh options, e.g. DEPLOY_SSH_OPTS="-o ProxyJump=bastion"
# shellcheck disable=SC2206
[[ -n "${DEPLOY_SSH_OPTS:-}" ]] && SSH_OPTS+=($DEPLOY_SSH_OPTS)

cd "$(dirname "$0")"
echo "→ Uploading nginx config and systemd unit to $DEPLOY_USER@$DEPLOY_HOST"
scp "${SSH_OPTS[@]}" nginx.conf "$DEPLOY_USER@$DEPLOY_HOST:/tmp/realestate.nginx.conf"
scp "${SSH_OPTS[@]}" realestate.service "$DEPLOY_USER@$DEPLOY_HOST:/tmp/realestate.service"

echo "→ Installing nginx + Node.js 24 and configuring the site"
ssh "${SSH_OPTS[@]}" "$DEPLOY_USER@$DEPLOY_HOST" "DEPLOY_USER=$DEPLOY_USER bash -s" <<'REMOTE'
set -euo pipefail
if command -v apt-get >/dev/null; then
  sudo apt-get update -y
  sudo apt-get install -y nginx rsync curl ca-certificates
  if ! node -v 2>/dev/null | grep -q '^v24\.'; then
    curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
    sudo apt-get install -y nodejs
  fi
  SITES=/etc/nginx/sites-available; ENABLED=/etc/nginx/sites-enabled
  sudo install -m 644 /tmp/realestate.nginx.conf "$SITES/realestate"
  sudo ln -sfn "$SITES/realestate" "$ENABLED/realestate"
  sudo rm -f "$ENABLED/default"
else
  sudo dnf install -y nginx rsync
  if ! node -v 2>/dev/null | grep -q '^v24\.'; then
    curl -fsSL https://rpm.nodesource.com/setup_24.x | sudo bash -
    sudo dnf install -y nodejs
  fi
  # Amazon Linux: no sites-enabled; drop into conf.d and stop the stock default server
  sudo install -m 644 /tmp/realestate.nginx.conf /etc/nginx/conf.d/realestate.conf
  sudo sed -i 's/listen\(.*\)default_server;/listen\1;/' /etc/nginx/nginx.conf
fi
rm -f /tmp/realestate.nginx.conf

# Anti-scraping blocklist included by nginx.conf (keep existing entries on re-runs)
[[ -f /etc/nginx/realestate-blocklist.conf ]] || echo '# deny 203.0.113.7;   # one line per blocked IP or CIDR' | sudo tee /etc/nginx/realestate-blocklist.conf >/dev/null

# nginx creates its own cache dir under /var/cache/nginx on start
sudo mkdir -p /var/www/realestate/releases /var/www/realestate/shared /var/cache/nginx
sudo chown -R "$DEPLOY_USER":"$DEPLOY_USER" /var/www/realestate
touch /var/www/realestate/shared/.env && chmod 600 /var/www/realestate/shared/.env
# Placeholder until the first deploy (static only; the Node service starts on first deploy)
if [[ ! -e /var/www/realestate/current ]]; then
  mkdir -p /var/www/realestate/releases/initial/client
  echo '<!doctype html><title>Coming soon</title><h1>Coming soon</h1>' > /var/www/realestate/releases/initial/client/index.html
  ln -sfn /var/www/realestate/releases/initial /var/www/realestate/current
fi

# Node server for listings/search, managed by systemd
sed "s/__USER__/$DEPLOY_USER/" /tmp/realestate.service | sudo tee /etc/systemd/system/realestate.service >/dev/null
rm -f /tmp/realestate.service
sudo systemctl daemon-reload
sudo systemctl enable realestate
# nginx needs to traverse the path
sudo chmod 755 /var/www /var/www/realestate

sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
echo "✓ nginx is serving /var/www/realestate/current/client (Node $(node -v) installed)"
REMOTE

echo "✓ Setup complete. Next: ./deploy/deploy.sh"
echo "  (Make sure the EC2 security group allows inbound TCP 80, plus 443 later for HTTPS.)"
