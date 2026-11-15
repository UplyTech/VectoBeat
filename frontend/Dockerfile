# Stage 1: Builder
FROM node:22-alpine AS builder
WORKDIR /app

# Install dependencies
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# Copy source and build
COPY frontend ./
COPY plan-capabilities.json ./plan-capabilities.json

# Nur Platzhalter für den Build (Prisma generate, next build). Echte Werte (DATABASE_URL,
# Schlüssel, Stripe) gehören nicht in Build-Argumente oder Image-Schichten; sie kommen zur
# Laufzeit aus der env_file des Servers (deploy/compose.yaml).
ENV DATABASE_URL="mysql://build:build@localhost:3306/build"

# Generate Prisma client and build application
RUN STRIPE_SECRET_KEY="dummy_stripe_key" \
    DATA_ENCRYPTION_KEY="dummy_encryption_key_32_chars_exactly_!!!!" \
    npx prisma generate && \
    STRIPE_SECRET_KEY="dummy_stripe_key" \
    DATA_ENCRYPTION_KEY="dummy_encryption_key_32_chars_exactly_!!!!" \
    npm run build

# Stage 2: Runner
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3060

# Install production dependencies only and clean cache
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --only=production && \
    npm cache clean --force && \
    rm -rf /tmp/* /var/cache/apk/*

# Copy built artifacts and necessary configuration
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/plan-capabilities.json ./plan-capabilities.json

# Ensure Prisma client is available
RUN DATABASE_URL="mysql://dummy:dummy@localhost:3306/dummy" npx prisma generate

RUN addgroup -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs && chown -R nextjs:nodejs /app
USER nextjs

EXPOSE 3060
CMD ["sh", "-c", "npx prisma db push && npm start"]
