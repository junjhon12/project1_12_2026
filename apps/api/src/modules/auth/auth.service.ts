import type {
  DemoLoginInput,
  LoginInput,
  RegisterInput,
  Role,
} from "@provisions/shared";
import { Errors } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { signAccessToken } from "./jwt.js";
import { hashPassword, verifyPassword } from "./password.js";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  isDemo: boolean;
  vendorId: string | null;
  vendor: {
    id: string;
    slug: string;
    name: string;
    region: string;
  } | null;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

const USER_PUBLIC_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  isDemo: true,
  vendorId: true,
  vendor: {
    select: {
      id: true,
      slug: true,
      name: true,
      region: true,
    },
  },
} as const;

function buildAuthResult(user: PublicUser): AuthResult {
  const accessToken = signAccessToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    vendorId: user.vendorId,
    isDemo: user.isDemo,
  });
  return { user, accessToken };
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    select: { id: true },
  });

  if (existing) {
    throw Errors.conflict("An account with this email already exists");
  }

  if (input.role === "ADMIN" && (!input.vendorName || !input.vendorRegion)) {
    throw Errors.validation("Vendor registration requires vendorName and vendorRegion", [
      { path: "body.vendorName", message: "vendorName is required for ADMIN role" },
      { path: "body.vendorRegion", message: "vendorRegion is required for ADMIN role" },
    ]);
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.$transaction(async (tx) => {
    let vendorId: string | null = null;

    if (input.role === "ADMIN" && input.vendorName && input.vendorRegion) {
      const baseSlug = slugify(input.vendorName) || "vendor";
      const suffix = Math.random().toString(36).slice(2, 6);
      const vendor = await tx.vendor.create({
        data: {
          name: input.vendorName,
          region: input.vendorRegion,
          slug: `${baseSlug}-${suffix}`,
          description: `Regional provisions supplier based in ${input.vendorRegion}.`,
        },
        select: { id: true },
      });
      vendorId = vendor.id;
    }

    return tx.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash,
        name: input.name,
        role: input.role,
        vendorId,
      },
      select: USER_PUBLIC_SELECT,
    });
  });

  return buildAuthResult(user);
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const record = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    select: {
      ...USER_PUBLIC_SELECT,
      passwordHash: true,
    },
  });

  if (!record) {
    throw Errors.unauthorized("Invalid email or password");
  }

  const isValid = await verifyPassword(input.password, record.passwordHash);
  if (!isValid) {
    throw Errors.unauthorized("Invalid email or password");
  }

  const { passwordHash: _omitted, ...user } = record;
  return buildAuthResult(user);
}

export async function loginDemoUser(input: DemoLoginInput): Promise<AuthResult> {
  const user = await prisma.user.findFirst({
    where: {
      isDemo: true,
      role: input.role,
    },
    select: USER_PUBLIC_SELECT,
    orderBy: { createdAt: "asc" },
  });

  if (!user) {
    throw Errors.notFound(`No demo account seeded for role ${input.role}`);
  }

  return buildAuthResult(user);
}

export async function getUserProfile(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user) {
    throw Errors.notFound("User account not found");
  }

  return user;
}