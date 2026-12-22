import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { openApiSpec } from "./docs/openapi.js";
import { asyncHandler } from "./lib/asyncHandler.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { sendError, sendSuccess } from "./lib/response.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { handleStripeWebhookEvent } from "./modules/orders/orders.service.js";
import { ordersRouter } from "./modules/orders/orders.routes.js";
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

  // Stripe webhook requires raw body bytes for signature verification before express.json().
  app.post(
    "/api/v1/orders/webhooks/stripe",
    express.raw({ type: "application/json" }),
    asyncHandler(async (req, res) => {
      const signatureHeader = req.headers["stripe-signature"];
      const signature =
        typeof signatureHeader === "string" ? signatureHeader : undefined;
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(JSON.stringify(req.body ?? ""));
      const result = await handleStripeWebhookEvent(rawBody, signature);
      sendSuccess(res, result);
    })
  );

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

  app.get("/api-docs.json", (_req, res) => {
    res.json(openApiSpec);
  });
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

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
  app.use("/api/v1/orders", ordersRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}