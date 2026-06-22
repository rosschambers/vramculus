# 1. deps — install with the lockfile
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# 2. build — produce the Next.js standalone output
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 3. runtime — minimal, non-root
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV CACHE_DIR=/data
ENV PORT=8462
ENV HOSTNAME=0.0.0.0
RUN addgroup -g 1001 nodejs \
    && adduser -u 1001 -G nodejs -S nextjs \
    && mkdir -p /data && chown nextjs:nodejs /data
COPY --from=build /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 8462
CMD ["node", "server.js"]
