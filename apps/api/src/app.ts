import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { sendError, sendSuccess } from "./lib/response.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { productsRouter } from "./modules/products/products.routes.js";
import { vendorsRouter } from "./modules/vendors/vendors.routes.js";

export function createApp(): Express {
  const app = express();

  const allowedOrigins = env.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(pinoHttp({ logger }));
  app.use(cookieParser());

  // Note: Stripe webhook route (express.raw) will be mounted here before express.json() in the orders milestone.
  app.use(express.json({ limit: "1mb" }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => {
      sendError(
        res,
        429,
        "RATE_LIMITED",
        "Too many requests, please try again later"
      );
    },
  });

  app.use("/api", apiLimiter);

  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      sendSuccess(res, {
        status: "ok",
        database: "connected",
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      logger.error({ err }, "Health check failed");
      sendError(res, 503, "INTERNAL_ERROR", "Database is currently unavailable");
    }
  });

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/products", productsRouter);
  app.use("/api/v1/vendors", vendorsRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}