import type { Role } from "@provisions/shared";

export interface AuthContext {
  userId: string;
  email: string;
  role: Role;
  vendorId: string | null;
  isDemo: boolean;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
    interface Locals {
      validatedQuery?: unknown;
      validatedParams?: unknown;
      tenantVendorId?: string;
    }
  }
}