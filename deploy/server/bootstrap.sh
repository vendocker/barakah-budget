#!/usr/bin/env bash
# One-time (idempotent) setup of a fresh Ubuntu 24.04 VPS for Barakah Budget staging or production.
# Run as root from your machine:
#   ssh root@<host> 'bash -s' -- "<deploy-user-ssh-public-key>" < deploy/server/bootstrap.sh
# See docs/runbooks/provision-server.md.
set -euo pipefail

PUBKEY="${1:-${DEPLOY_PUBKEY:-}}"
if [ "$(id -u)" -ne 0 ]; then echo "Run as root." >&2; exit 1; fi
if [ -z "$PUBKEY" ]; then echo "Pass the deploy user's SSH public key as the first argument." >&2; exit 1; fi
# shellcheck disable=SC1091
. /etc/os-release
if [ "${ID:-}" != "ubuntu" ]; then echo "This script supports Ubuntu (24.04 LTS) only." >&2; exit 1; fi

export DEBIAN_FRONTEND=noninteractive

echo "==> Base packages"
apt-get update -q
apt-get install -yq ca-certificates curl ufw unattended-upgrades

echo "==> Docker Engine + Compose plugin (official apt repository)"
if ! command -v docker > /dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -q
  apt-get install -yq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

echo "==> deploy user"
id deploy > /dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys
grep -qxF "$PUBKEY" /home/deploy/.ssh/authorized_keys || echo "$PUBKEY" >> /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

echo "==> Firewall (22, 80, 443)"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> Automatic security updates"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF

echo "==> /opt/barakah"
install -d -m 750 -o deploy -g deploy /opt/barakah /opt/barakah/backups

echo "==> Nightly database backup (03:15, kept 14 days)"
cat > /etc/cron.d/barakah-backup <<'EOF'
15 3 * * * deploy bash /opt/barakah/backup-cron.sh >> /opt/barakah/backups/backup.log 2>&1
EOF
chmod 644 /etc/cron.d/barakah-backup

echo "Done. Next: add this host's secrets to the GitHub environment and run a deploy (docs/runbooks/provision-server.md)."
