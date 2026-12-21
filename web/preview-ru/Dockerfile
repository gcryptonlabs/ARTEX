# syntax=docker/dockerfile:1
# Build from the repository root. Only the web preview is included.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS ui
WORKDIR /ui
COPY web/package.json web/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY web/next.config.mjs web/postcss.config.mjs web/tsconfig.json ./
COPY web/public ./public
COPY web/src ./src
COPY web/preview-ru/check.mjs ./preview-ru/check.mjs
ENV NEXT_PUBLIC_MOCK=1 NEXT_PUBLIC_ARTEX_LOCALE=ru NEXT_TELEMETRY_DISABLED=1
RUN npm run build:static && node preview-ru/check.mjs

FROM --platform=$BUILDPLATFORM golang:1.26-alpine AS static
WORKDIR /preview
COPY web/preview-ru/go.mod web/preview-ru/*.go ./
RUN go test ./...
ARG TARGETARCH
RUN CGO_ENABLED=0 GOOS=linux GOARCH=$TARGETARCH go build -trimpath -buildvcs=false -ldflags="-s -w" -o /serve .

FROM scratch
ARG REVISION=unknown
LABEL org.opencontainers.image.title="ARTEX RU static UI demo" \
      org.opencontainers.image.revision=$REVISION \
      org.opencontainers.image.source="https://github.com/gcryptonlabs/ARTEX"
COPY --from=static /serve /serve
COPY --from=ui /ui/out /site
COPY LICENSE /LICENSE
COPY web/LICENSE /WEB-LICENSE
WORKDIR /
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/serve"]
