#!/usr/bin/env bash
#
# Prepares the way from a machine of GitHub to the Docker on our server. Afterwards
# DOCKER_HOST=ssh://vectobeat-server works for docker and docker compose. Nothing is copied to the server.
#
# DEPLOY_SSH_HOST      address of the server
# DEPLOY_SSH_USER      user who may use Docker there
# DEPLOY_SSH_KEY       private key of this user
# DEPLOY_SSH_HOST_KEY  /etc/ssh/ssh_host_ed25519_key.pub of the server, so that nobody can pretend to be it
# DEPLOY_SSH_PORT      default: 22
set -euo pipefail

missing=""
for name in DEPLOY_SSH_HOST DEPLOY_SSH_USER DEPLOY_SSH_KEY DEPLOY_SSH_HOST_KEY; do
  [ -n "${!name:-}" ] || missing="$missing $name"
done
if [ -n "$missing" ]; then
  echo "::error::These secrets are missing:$missing. Nothing was deployed. docs/operations.md, section Deploys, says what belongs in them."
  exit 1
fi
port="${DEPLOY_SSH_PORT:-22}"
[[ "$port" =~ ^[0-9]+$ ]] || { echo "::error::DEPLOY_SSH_PORT is not a number"; exit 1; }
[[ "$DEPLOY_SSH_HOST" =~ ^[A-Za-z0-9.:-]+$ && "$DEPLOY_SSH_USER" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "::error::DEPLOY_SSH_HOST or DEPLOY_SSH_USER has characters that do not belong there"; exit 1; }
read -r kind value _ <<< "$DEPLOY_SSH_HOST_KEY"
[[ "$kind" == ssh-* || "$kind" == ecdsa-* ]] || { echo "::error::DEPLOY_SSH_HOST_KEY has to start with the kind of the key, for example ssh-ed25519"; exit 1; }

umask 077
mkdir -p ~/.ssh/vectobeat
# A key that was pasted on Windows has carriage returns, and ssh refuses it.
printf '%s\n' "$DEPLOY_SSH_KEY" | tr -d '\r' > ~/.ssh/vectobeat/key
printf 'vectobeat-server %s %s\n' "$kind" "$value" > ~/.ssh/vectobeat/known_hosts
cat >> ~/.ssh/config <<CONFIG

Host vectobeat-server
  HostName $DEPLOY_SSH_HOST
  Port $port
  User $DEPLOY_SSH_USER
  HostKeyAlias vectobeat-server
  HostKeyAlgorithms $([ "$kind" = ssh-rsa ] && echo rsa-sha2-512,rsa-sha2-256 || echo "$kind")
  UserKnownHostsFile ~/.ssh/vectobeat/known_hosts
  StrictHostKeyChecking yes
  IdentityFile ~/.ssh/vectobeat/key
  IdentitiesOnly yes
  BatchMode yes
  ConnectTimeout 20
  ServerAliveInterval 15
  ServerAliveCountMax 8
  # One connection for all commands.
  ControlMaster auto
  ControlPath ~/.ssh/vectobeat/%C
  ControlPersist 120
CONFIG

ssh-keygen -y -P "" -f ~/.ssh/vectobeat/key >/dev/null 2>&1 || { echo "::error::DEPLOY_SSH_KEY is not a private key without a passphrase"; exit 1; }
if ! docker -H ssh://vectobeat-server version --format 'Docker {{.Server.Version}} on the server, {{.Server.Arch}}'; then
  echo "::error::The Docker on the server does not answer. Nothing was deployed."
  exit 1
fi
if [ "$(docker -H ssh://vectobeat-server version --format '{{.Server.Arch}}')" != "$(docker version --format '{{.Server.Arch}}')" ]; then
  echo "::error::The server has another kind of processor than the machine that builds the images"
  exit 1
fi
