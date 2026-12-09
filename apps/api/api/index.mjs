// Vercel serverless entry point for the Fastify API.
//
// `npm run build:vercel` bundles src/ (and ../packages/schemas) into
// dist/vercel.mjs, an ES module (see scripts/bundle-vercel.mjs). It must be
// ESM: Vercel's loader cannot require() ESM-only packages such as zod.
// vercel.json sends every request to this function. Locally, keep using
// `npm run dev` (src/server.ts), which starts a normal HTTP server.
import app from "../dist/vercel.mjs";

export default async function handler(req, res) {
  await app.ready();
  app.server.emit("request", req, res);
}
