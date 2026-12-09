import fastifyCors from "@fastify/cors";
import { FastifyInstance } from "fastify";
import fp from "fastify-plugin";

import { env } from "@/config";

export default fp(async (app: FastifyInstance) => {
  // ALLOWED_ORIGINS lists the site URLs that may call the API from the browser
  // (e.g. "https://pipoca-agil.vercel.app,https://www.pipocaagil.com.br").
  // When it is empty every origin is accepted, as before.
  const allowedOrigins = env.ALLOWED_ORIGINS;
  if (allowedOrigins.length === 0) {
    app.log.warn("ALLOWED_ORIGINS is empty: CORS accepts any origin.");
  }

  app.register(fastifyCors, {
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    credentials: true,
    maxAge: 86400, // 24 hours
  });
});
