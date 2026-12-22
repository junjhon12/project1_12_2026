import {
  DemoLoginSchema,
  LoginSchema,
  RegisterSchema,
  type DemoLoginInput,
  type LoginInput,
  type RegisterInput,
} from "@provisions/shared";
import { Router, type Response } from "express";
import { env } from "../../config/env.js";
import { asyncHandler } from "../../lib/asyncHandler.js";
import { Errors } from "../../lib/errors.js";
import { sendSuccess } from "../../lib/response.js";
import { AUTH_COOKIE_NAME, requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  getUserProfile,
  loginDemoUser,
  loginUser,
  registerUser,
} from "./auth.service.js";

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function setAuthCookie(res: Response, token: string): void {
  const isProd = env.NODE_ENV === "production";
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: COOKIE_MAX_AGE_MS,
    path: "/",
  });
}

export const authRouter = Router();

authRouter.post(
  "/register",
  validate({ body: RegisterSchema }),
  asyncHandler(async (req, res) => {
    const input = req.body as RegisterInput;
    const result = await registerUser(input);
    setAuthCookie(res, result.accessToken);
    sendSuccess(res, result, 201);
  })
);

authRouter.post(
  "/login",
  validate({ body: LoginSchema }),
  asyncHandler(async (req, res) => {
    const input = req.body as LoginInput;
    const result = await loginUser(input);
    setAuthCookie(res, result.accessToken);
    sendSuccess(res, result);
  })
);

authRouter.post(
  "/demo",
  validate({ body: DemoLoginSchema }),
  asyncHandler(async (req, res) => {
    const input = req.body as DemoLoginInput;
    const result = await loginDemoUser(input);
    setAuthCookie(res, result.accessToken);
    sendSuccess(res, result);
  })
);

authRouter.post("/logout", (_req, res) => {
  const isProd = env.NODE_ENV === "production";
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
  sendSuccess(res, { loggedOut: true });
});

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.auth) {
      throw Errors.unauthorized();
    }
    const user = await getUserProfile(req.auth.userId);
    sendSuccess(res, { user });
  })
);