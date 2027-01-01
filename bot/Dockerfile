# Stage 1: Builder
FROM python:3.14-alpine3.22 AS builder
WORKDIR /app

# Install build dependencies
RUN apk add --no-cache gcc musl-dev libffi-dev libsodium-dev make

# Exactly the versions and checksums of the lockfile (scripts/lock_bot.sh), in a prefix of their own
COPY bot/requirements.txt .
RUN --mount=type=cache,target=/root/.cache/pip pip install --prefix=/install --no-warn-script-location --require-hashes -r requirements.txt

# Stage 2: Runner
FROM python:3.14-alpine3.22 AS runner
WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    CONFIG_PATH=/app/config.yml

# Fixes for the system that are newer than the base image, then only what is needed to run
RUN apk upgrade --no-cache && \
    apk add --no-cache libsodium && \
    rm -rf /var/cache/apk/* /tmp/*

# Copy installed python packages from builder
COPY --from=builder /install /usr/local

# Copy application source code
COPY bot/src ./src
# The client for the licence, see bot/vendor/README.md
COPY bot/vendor ./vendor
COPY bot/config.yml ./config.yml
# Shared plan definitions (also used by the control panel); without them every
# server falls back to the free plan.
COPY plan-capabilities.json ./plan-capabilities.json

# Create non-root user
RUN adduser -D vectode && \
    mkdir -p /app/data && \
    chown -R vectode:vectode /app

USER vectode

CMD ["python", "-m", "src.main"]
