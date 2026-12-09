// Vercel serverless entry point for the Fastify API.
//
// `npm run build` compiles src/ (and ../packages/schemas) to dist/ and rewrites
// the "@/..." import aliases to relative paths, so this file only loads plain JS.
// vercel.json sends every request to this function. Locally, keep using
// `npm run dev` (src/server.ts), which starts a normal HTTP server.

// eslint-disable-next-line @typescript-eslint/no-require-imports
const app = require("../dist/api/src/app.js").default;

module.exports = async function handler(req, res) {
  await app.ready();
  app.server.emit("request", req, res);
};
