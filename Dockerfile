FROM rust:1-slim AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release && strip target/release/yt-cabs-rust
FROM debian:bookworm-slim
RUN useradd -r -u 10001 ytcabs && mkdir -p /app/public /data && chown -R ytcabs /app /data
WORKDIR /app
COPY --from=build /src/target/release/yt-cabs-rust /app/yt-cabs-rust
COPY public ./public
USER ytcabs
ENV PORT=8080 PUBLIC_DIR=/app/public DATA_FILE=/data/data.json
EXPOSE 8080
CMD ["/app/yt-cabs-rust"]
