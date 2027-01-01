#!/usr/bin/env bash
#
# An SSH server on this machine with the same restricted key as on the real server, and the connection to it.
# Only for CI: it writes to ~/.ssh.
set -euo pipefail

dir="$(mktemp -d)"
ssh-keygen -q -t ed25519 -N "" -f "$dir/user"
ssh-keygen -q -t ed25519 -N "" -f "$dir/host"
ssh-keygen -q -t ed25519 -N "" -f "$dir/other"
echo "restrict,command=\"docker system dial-stdio\" $(cat "$dir/user.pub")" > "$dir/authorized_keys"
chmod 600 "$dir/authorized_keys"
trap 'status=$?; [ "$status" -eq 0 ] || sudo tail -20 "$dir/log"; exit "$status"' EXIT
sudo mkdir -p /run/sshd
# UsePAM, because without it sshd refuses the user of the machine, who has no password.
sudo "$(command -v sshd || echo /usr/sbin/sshd)" -f /dev/null -p 2222 -h "$dir/host" -E "$dir/log" -o PidFile="$dir/pid" \
  -o ListenAddress=127.0.0.1 -o AuthorizedKeysFile="$dir/authorized_keys" -o StrictModes=no -o PasswordAuthentication=no -o UsePAM=yes

connect() {
  DEPLOY_SSH_HOST=127.0.0.1 DEPLOY_SSH_PORT=2222 DEPLOY_SSH_USER="$(id -un)" DEPLOY_SSH_KEY="$(cat "$dir/user")" \
    DEPLOY_SSH_HOST_KEY="$1" bash .github/scripts/deploy-connect.sh
}
if connect "" >/dev/null 2>&1; then echo "::error::it went on without the key of the server"; exit 1; fi
if connect "$(cat "$dir/other.pub")" >/dev/null 2>&1; then echo "::error::it accepted another server"; exit 1; fi
rm -rf ~/.ssh/vectobeat
sed -i '/^Host vectobeat-server$/,$d' ~/.ssh/config
connect "$(cat "$dir/host.pub")"
# The key opens Docker and nothing else.
if [[ "$(ssh vectobeat-server echo shell < /dev/null 2>/dev/null || true)" == shell* ]]; then echo "::error::the key opens a shell"; exit 1; fi
echo "ok connection to Docker over SSH"
