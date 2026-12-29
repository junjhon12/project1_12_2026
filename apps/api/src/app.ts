import { randomUUID } from "node:crypto";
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
import { attachRequestId } from "./middleware/requestId.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { ordersRouter } from "./modules/orders/orders.routes.js";
import { handleStripeWebhookEvent } from "./modules/orders/orders.service.js";
import { productsRouter } from "./modules/products/products.routes.js";
import { vendorsRouter } from "./modules/vendors/vendors.routes.js";

function createLimiter(windowMs: number, limit: number, message: string) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => {
      sendError(res, 429, "RATE_LIMITED", message);
    },
  });
}

export function createApp(): Express {
  const app = express();

  app.set("trust proxy", 1);

  const allowedOrigins = new Set(
    env.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  );

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    })
  );

  app.use(attachRequestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const existing = res.locals.requestId;
        if (typeof existing === "string" && existing.length > 0) {
          return existing;
        }
        const header = req.headers["x-request-id"];
        return typeof header === "string" && header.length > 0
          ? header
          : randomUUID();
      },
      customProps: (req, res) => {
        const requestId =
          typeof res.locals.requestId === "string" && res.locals.requestId.length > 0
            ? res.locals.requestId
            : req.headers["x-request-id"];
        return { requestId };
      },
    })
  );
  app.use(cookieParser());

  // Stripe webhook requires raw body bytes for signature verification before express.json().
  app.post(
    "/api/v1/orders/webhooks/stripe",
    express.raw({ type: "application/json" }),
    asyncHandler(async (req, res) => {
      const signatureHeader = req.headers["stripe-signature"];
      const signature =
        typeof signatureHeader === "string" ? signatureHeader : undefined;

      if (!Buffer.isBuffer(req.body)) {
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Raw request body is required for Stripe signature verification"
        );
        return;
      }

      const result = await handleStripeWebhookEvent(req.body, signature);
      sendSuccess(res, result);
    })
  );

  app.use(express.json({ limit: "1mb" }));

  const apiLimiter = createLimiter(
    15 * 60 * 1000,
    200,
    "Too many requests, please try again later"
  );
  const authLimiter = createLimiter(
    15 * 60 * 1000,
    25,
    "Too many authentication attempts, please try again later"
  );
  const checkoutLimiter = createLimiter(
    60 * 1000,
    20,
    "Too many checkout requests, please try again shortly"
  );

  app.use("/api", apiLimiter);
  app.use("/api/v1/auth", authLimiter);
  app.use("/api/v1/orders/checkout", checkoutLimiter);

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