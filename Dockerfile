# Playwright's image ships Node and Chromium with its system libraries (needed for PDF export).
FROM mcr.microsoft.com/playwright:v1.63.0-noble

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
COPY prisma ./prisma
# npm ci: install exactly what package-lock.json pins; fails if it is out of sync with package.json.
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 10000
# Apply pending migrations, then serve on Render's port.
CMD ["sh", "-c", "npx prisma migrate deploy && npx next start -p ${PORT:-10000}"]
