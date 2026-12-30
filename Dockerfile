# YT Cabs Blood server image (final82).
# Runtime needs only the Blood binary + public/; docs, tests, sources and
# caches are excluded from the build context by .dockerignore.
# curl + ca-certificates are required at runtime: the Blood server shells
# out to curl for HTTPS calls (AI providers, Razorpay, maps).
# Base pinned to the Debian bookworm release tag (never latest);
# a digest pin needs a verified digest from the registry, which
# must be recorded here deliberately when next pulled.
FROM debian:bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates util-linux \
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
    DATA_FILE=/data/data.json \
    YT_REQUIRE_VOLUME=1
EXPOSE 8080
# final81: entry starts root ONLY to migrate /data ownership, then drops
# to uid 10001 (ytcabs) via setpriv before exec'ing the server, so the
# server process itself never runs as root. final59 failed because the
# volume was root-owned and nothing chowned it first.
USER root
# Healthy means more than HTTP 200: ok + data writable
# ("persistent":true). final62 version-agnostic: a release bump must
# never make the healthcheck unpassable (final61 shipped final60 grep).
# final64 health divergence: railway.json healthcheckPath=/api/health
# only sees the HTTP status, so Railway and this HEALTHCHECK agree
# ONLY if the backend returns non-200 whenever persistent:false.
# Keep both body greps here; test.sh pins the two configs together
# (same path, greps present, Railway timeout >= this budget:
# start-period 20s + interval 30s x retries 3 = 110s <= 120s).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD h=$(curl -fsS "http://127.0.0.1:${PORT:-8080}/api/health") \
   && printf '%s' "$h" | grep -q '"persistent":true' \
   && printf '%s' "$h" | grep -q '"ok":true'
# Exec-form CMD. The /bin/sh -c wrapper exists only to expand Railway's
# $PORT / $DATA_FILE into argv (the Blood binary takes serve [port]
# [data.json] and does not read those env vars itself); `exec` replaces
# the shell so the server is PID 1 and receives SIGTERM directly.
# If the backend learns to read PORT/DATA_FILE, simplify to:
#   CMD ["/app/ytcabs-blood", "serve"]
CMD ["/bin/sh", "-c", "mkdir -p /data && if [ -z \"$SESSION_SECRET\" ] || [ ${#SESSION_SECRET} -lt 32 ]; then if [ ! -s /data/.session_secret ]; then head -c 48 /dev/urandom | od -An -tx1 | tr -d \" \\n\" > /data/.session_secret; chmod 600 /data/.session_secret; fi; SESSION_SECRET=$(cat /data/.session_secret); export SESSION_SECRET; fi; chown -R ytcabs:ytcabs /data && exec setpriv --reuid=10001 --regid=10001 --clear-groups /app/ytcabs-blood serve \"${PORT:-8080}\" \"${DATA_FILE:-/data/data.json}\""]
