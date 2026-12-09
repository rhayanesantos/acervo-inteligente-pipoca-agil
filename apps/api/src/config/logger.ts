import pino from "pino";

import { env } from "./env";

// pino-pretty runs in a worker thread, which does not work inside serverless
// functions (Vercel). Use it only for local development; elsewhere log JSON.
const usePrettyLogs = env.NODE_ENV === "development" && !process.env.VERCEL;

export const logger = pino({
  level: env.LOG_LEVEL,
  enabled: env.LOG,
  ...(usePrettyLogs
    ? {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "yyyy-mm-dd HH:MM:ss.l o",
          },
        },
      }
    : {}),
});

export const loggerAdapter = {
  disabled: !env.LOG,
  log: (level: string, message: string, ...args: unknown[]) => {
    switch (level) {
      case "debug":
        logger.debug(args, message);
        break;
      case "info":
        logger.info(args, message);
        break;
      case "warn":
        logger.warn(args, message);
        break;
      case "error":
        logger.error(args, message);
        break;
    }
  },
};
