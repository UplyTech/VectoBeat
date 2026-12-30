# Stage 1: Builder
FROM node:25-alpine AS builder
WORKDIR /app

# Install dependencies
COPY frontend/package.json frontend/package-lock.json ./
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

# Generate Prisma client and build application
RUN STRIPE_SECRET_KEY="dummy_stripe_key" \
    DATA_ENCRYPTION_KEY="dummy_encryption_key_32_chars_exactly_!!!!" \
    npx prisma generate && \
    STRIPE_SECRET_KEY="dummy_stripe_key" \
    DATA_ENCRYPTION_KEY="dummy_encryption_key_32_chars_exactly_!!!!" \
    npm run build

# Stage 2: Runner
FROM node:25-alpine AS runner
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
COPY --from=builder /app/content ./content
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/plan-capabilities.json ./plan-capabilities.json

# Ensure Prisma client is available
RUN DATABASE_URL="mysql://dummy:dummy@localhost:3306/dummy" npx prisma generate

RUN addgroup -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs && chown -R nextjs:nodejs /app
USER nextjs

EXPOSE 3060
CMD ["sh", "-c", "npx prisma db push && npm start"]
