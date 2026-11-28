FROM node:24.15.0-bookworm-slim AS build
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
ENV PATH="/usr/local/lib/node_modules/npm/node_modules/node-gyp/bin:${PATH}"
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
ARG VITE_APP_TITLE
ENV VITE_APP_TITLE=$VITE_APP_TITLE
RUN pnpm build && pnpm install --prod --offline --frozen-lockfile

FROM node:24.15.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build /app/.output ./.output
COPY --from=build /app/node_modules ./node_modules
COPY package.json ./
COPY drizzle ./drizzle
COPY scripts/start.mjs scripts/migrate-db.mjs scripts/admin.mjs ./scripts/
COPY src/env.ts ./src/env.ts
COPY src/server/auth/model.ts src/server/auth/service.ts src/server/auth/admin.ts ./src/server/auth/
COPY src/server/scores/model.ts ./src/server/scores/model.ts
COPY src/server/subject-translations/model.ts ./src/server/subject-translations/model.ts
COPY src/server/lib/db ./src/server/lib/db
RUN install -d -o node -g node /app/data
USER node
EXPOSE 3000
CMD ["node", "scripts/start.mjs"]
