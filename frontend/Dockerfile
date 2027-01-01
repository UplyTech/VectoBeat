# Stage 1: Builder
FROM node:26-alpine AS builder
WORKDIR /app

# Install dependencies
COPY frontend/package.json frontend/package-lock.json ./
COPY frontend/vendor ./vendor
RUN --mount=type=cache,target=/root/.npm npm ci

# Copy source and build
COPY frontend ./
COPY plan-capabilities.json ./plan-capabilities.json

# Build arguments and environment variables
# Only for prisma generate and the build; the runtime value comes from the env file.
ARG DATABASE_URL=mysql://build:build@127.0.0.1:3306/vectobeat
ENV DATABASE_URL=${DATABASE_URL}
# The CSP header is written into the build output (next.config.mjs headers()),
# so extra image origins have to be known here, not at runtime.
ARG CSP_IMG_SOURCES=
ENV CSP_IMG_SOURCES=${CSP_IMG_SOURCES}

# Next.js writes NEXT_PUBLIC_* into the scripts of the pages, so the public values have to be known here too.
ARG NEXT_PUBLIC_URL=https://vectobeat.uplytech.de
ARG NEXT_PUBLIC_DISCORD_CLIENT_ID=
ARG NEXT_PUBLIC_DISCORD_SERVER_ID=
ARG NEXT_PUBLIC_INVITE_TO_WELCOME=
ARG NEXT_PUBLIC_PRICING_CURRENCY=
ENV NEXT_PUBLIC_URL=${NEXT_PUBLIC_URL} \
    NEXT_PUBLIC_DISCORD_CLIENT_ID=${NEXT_PUBLIC_DISCORD_CLIENT_ID} \
    NEXT_PUBLIC_DISCORD_SERVER_ID=${NEXT_PUBLIC_DISCORD_SERVER_ID} \
    NEXT_PUBLIC_INVITE_TO_WELCOME=${NEXT_PUBLIC_INVITE_TO_WELCOME} \
    NEXT_PUBLIC_PRICING_CURRENCY=${NEXT_PUBLIC_PRICING_CURRENCY}

# Generate Prisma client and build application
RUN STRIPE_SECRET_KEY="dummy_stripe_key" \
    DATA_ENCRYPTION_KEY="dummy_encryption_key_32_chars_exactly_!!!!" \
    npx prisma generate && \
    STRIPE_SECRET_KEY="dummy_stripe_key" \
    DATA_ENCRYPTION_KEY="dummy_encryption_key_32_chars_exactly_!!!!" \
    npm run build

# Stage 2: Runner
FROM node:26-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3060

# Fixes for the system that are newer than the base image
RUN apk upgrade --no-cache

# Install production dependencies only and clean cache
COPY frontend/package.json frontend/package-lock.json ./
COPY frontend/vendor ./vendor
RUN npm ci --omit=dev && \
    npm cache clean --force && \
    rm -rf /tmp/* /var/cache/apk/*

# Copy built artifacts and necessary configuration
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/content ./content
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/plan-capabilities.json ./plan-capabilities.json
COPY --from=builder /app/scripts/migrate.mjs ./scripts/migrate.mjs
COPY --from=builder /app/lib/database-url.mjs ./lib/database-url.mjs

# The client of Prisma. Afterwards npm is no longer needed, and it only brings advisories of its own
RUN DATABASE_URL="mysql://dummy:dummy@localhost:3306/dummy" node node_modules/prisma/build/index.js generate && \
    rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /opt/yarn*

RUN mkdir -p uploads/blog && addgroup -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs && chown -R nextjs:nodejs /app
USER nextjs

EXPOSE 3060
# The database first (docs/operations.md). If that fails, the website does not start.
CMD ["sh", "-c", "node scripts/migrate.mjs && exec node node_modules/next/dist/bin/next start -p \"${PORT}\""]
