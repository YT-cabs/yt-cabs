FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY ytcabs-blood /app/ytcabs-blood
COPY public /app/public
ENV PUBLIC_DIR=/app/public
EXPOSE 8080
CMD ["/bin/sh","-c","exec /app/ytcabs-blood serve ${PORT:-8080} ${DATA_FILE:-/data/data.json}"]
