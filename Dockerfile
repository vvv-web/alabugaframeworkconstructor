# syntax=docker/dockerfile:1
ARG APP_VERSION=0.7.0
ARG VCS_REF=local
FROM node:24.19.0-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY vendor/ vendor/
COPY packages/document-core/package.json packages/document-core/package.json
COPY packages/ai/package.json packages/ai/package.json
COPY apps/editor/package.json apps/editor/package.json
COPY apps/ai-server/package.json apps/ai-server/package.json
ARG ALABUGA_NPM_REGISTRY
ARG ALABUGA_ALLOW_DOCKER_REGISTRY=0
COPY scripts/configure-registry.mjs scripts/configure-registry.mjs
RUN --mount=type=cache,target=/root/.npm --mount=type=secret,id=npmrc,target=/root/.npmrc if [ -n "$ALABUGA_NPM_REGISTRY" ]; then node scripts/configure-registry.mjs "$ALABUGA_NPM_REGISTRY"; fi && npm ci --maxsockets=1

FROM dependencies AS development
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]

FROM dependencies AS build
ARG VITE_FRAMEWORK_DOCS_URL=http://127.0.0.1:4391/
ARG APP_VERSION
ARG VCS_REF
ENV VITE_FRAMEWORK_DOCS_URL=$VITE_FRAMEWORK_DOCS_URL
ENV AF_APP_VERSION=$APP_VERSION AF_REVISION=$VCS_REF
COPY . .
RUN npm run build

FROM nginx:1.28.0-alpine AS web
ARG APP_VERSION
ARG VCS_REF
LABEL org.opencontainers.image.version=$APP_VERSION org.opencontainers.image.revision=$VCS_REF org.opencontainers.image.source=https://github.com/alexonderia/alabugaframeworkconstructor
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/site /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/demo/ || exit 1

FROM node:24.19.0-bookworm-slim AS api
ARG APP_VERSION
ARG VCS_REF
LABEL org.opencontainers.image.version=$APP_VERSION org.opencontainers.image.revision=$VCS_REF org.opencontainers.image.source=https://github.com/alexonderia/alabugaframeworkconstructor
WORKDIR /app
COPY --from=build /app/apps/ai-server/dist ./
RUN mkdir /state && chown node:node /state
USER node
ENV AF_AI_HOST=0.0.0.0 AF_AI_PORT=4176 AF_AI_STATE_DIR=/state AF_AI_ARTIFACT_DIR=/state AF_AI_ENFORCE_LOCK=1
ENV AF_APP_VERSION=$APP_VERSION AF_REVISION=$VCS_REF
EXPOSE 4176
HEALTHCHECK --interval=15s --timeout=5s CMD node -e "fetch('http://127.0.0.1:4176/api/ai/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "ai-server.js"]
