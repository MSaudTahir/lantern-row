# One image, one process: it builds the client and then serves it together with the game's
# WebSocket. Works anywhere that runs a container (Fly.io, Railway, Render, Koyeb, a VM).
FROM oven/bun:1-alpine

WORKDIR /app

# Source first: the root install's postinstall script builds the client's dependency tree too.
COPY . .
RUN bun install && bun run build

ENV PORT=8080
EXPOSE 8080
CMD ["bun", "server/server.js"]
