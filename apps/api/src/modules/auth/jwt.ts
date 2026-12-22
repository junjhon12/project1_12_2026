import { RoleSchema } from "@provisions/shared";
import jwt, { type SignOptions } from "jsonwebtoken";
import { z } from "zod";
import { env } from "../../config/env.js";
import { Errors } from "../../lib/errors.js";
import type { AuthContext } from "../../types/express.js";

const JwtPayloadSchema = z.object({
  userId: z.string().min(1),
  email: z.string().email(),
  role: RoleSchema,
  vendorId: z.string().min(1).nullable(),
  isDemo: z.boolean(),
});

export function signAccessToken(payload: AuthContext): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAccessToken(token: string): AuthContext {
  try {
    const decoded: unknown = jwt.verify(token, env.JWT_SECRET);
    const parsed = JwtPayloadSchema.safeParse(decoded);
    if (!parsed.success) {
      throw Errors.unauthorized("Invalid authentication token payload");
    }
    return parsed.data;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AppError") {
      throw err;
    }
    throw Errors.unauthorized("Invalid or expired authentication token");
  }
}