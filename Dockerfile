# YT Cabs Blood server image (final60).
# Runtime needs only the Blood binary + public/; docs, tests, sources and
# caches are excluded from the build context by .dockerignore.
# curl + ca-certificates are required at runtime: the Blood server shells
# out to curl for HTTPS calls (AI providers, Razorpay, maps).
FROM debian:bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && groupadd --system --gid 10001 ytcabs \
 && useradd --system --uid 10001 --gid ytcabs --home-dir /app \
      --shell /usr/sbin/nologin ytcabs \
 && mkdir -p /app /data \
 && chown ytcabs:ytcabs /app /data
WORKDIR /app
COPY --chown=ytcabs:ytcabs ytcabs-blood /app/ytcabs-blood
COPY --chown=ytcabs:ytcabs public /app/public
ENV PUBLIC_DIR=/app/public \
    PORT=8080 \
    DATA_FILE=/data/data.json
EXPOSE 8080
# final60: run as root. final59's non-root uid 10001 could not open the
# existing root-owned Railway /data volume (502, data untouched), so the
# USER directive is reverted to root until /data ownership is migrated
# with a verified backup. Do not re-add USER ytcabs without that migration.
USER root
# Healthy means more than HTTP 200: the data file must be writable
# ("persistent":true) and the running build must be this release
# ("version":"final60" -- catches a stale image still serving).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD h=$(curl -fsS "http://127.0.0.1:${PORT:-8080}/api/health") \
   && printf '%s' "$h" | grep -q '"persistent":true' \
   && printf '%s' "$h" | grep -q '"version":"final60"'
# Exec-form CMD. The /bin/sh -c wrapper exists only to expand Railway's
# $PORT / $DATA_FILE into argv (the Blood binary takes serve [port]
# [data.json] and does not read those env vars itself); `exec` replaces
# the shell so the server is PID 1 and receives SIGTERM directly.
# If the backend learns to read PORT/DATA_FILE, simplify to:
#   CMD ["/app/ytcabs-blood", "serve"]
CMD ["/bin/sh", "-c", "exec /app/ytcabs-blood serve \"${PORT:-8080}\" \"${DATA_FILE:-/data/data.json}\""]
