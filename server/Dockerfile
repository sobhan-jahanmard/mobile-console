# The online server as Vercel runs it. PORT is set by the host; 80 is Vercel's default.
FROM rust:1-slim-bookworm AS build
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
# The dependencies alone first, so a change of the code does not build them again
RUN mkdir src && echo 'fn main() {}' > src/main.rs && cargo build --release --locked && rm -rf src
COPY src src
COPY site site
COPY content.json billboards.json ads.json ./
RUN touch src/main.rs && cargo build --release --locked

FROM gcr.io/distroless/cc-debian12:nonroot
COPY --from=build /app/target/release/consolak-online /usr/local/bin/server
ENV PORT=80
ENTRYPOINT ["/usr/local/bin/server"]
