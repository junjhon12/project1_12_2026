import type { Prisma } from "@prisma/client";
import type { Role, UpdateVendorProfileInput } from "@provisions/shared";
import { Errors } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import {
  buildProductInclude,
  mapPublicProduct,
  type PublicProductDto,
} from "../products/products.service.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const LOW_STOCK_THRESHOLD = 5;

export interface PublicVendorDto {
  id: string;
  slug: string;
  name: string;
  region: string;
  description: string;
  logoUrl: string | null;
  activeProductCount: number;
}

export interface PublicVendorDetailDto {
  id: string;
  slug: string;
  name: string;
  region: string;
  description: string;
  logoUrl: string | null;
  products: PublicProductDto[];
}

export interface VendorSummaryDto {
  vendor: {
    id: string;
    slug: string;
    name: string;
    region: string;
    description: string;
    logoUrl: string | null;
    isActive: boolean;
    createdAt: string;
  };
  stats: {
    totalProducts: number;
    activeProducts: number;
    activeLots: number;
    expiringWithin3DaysLots: number;
    expiredLots: number;
    lowStockLots: number;
    pendingOrderItems: number;
  };
}

export interface VendorStaffMemberDto {
  id: string;
  email: string;
  name: string;
  role: Role;
  isDemo: boolean;
  createdAt: string;
}

export async function listPublicVendors(): Promise<PublicVendorDto[]> {
  const now = new Date();
  const vendors = await prisma.vendor.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      region: true,
      description: true,
      logoUrl: true,
      _count: {
        select: {
          products: {
            where: {
              isActive: true,
              lots: {
                some: {
                  expiresAt: { gt: now },
                  stock: { gt: 0 },
                },
              },
            },
          },
        },
      },
    },
  });

  return vendors.map((vendor) => ({
    id: vendor.id,
    slug: vendor.slug,
    name: vendor.name,
    region: vendor.region,
    description: vendor.description,
    logoUrl: vendor.logoUrl,
    activeProductCount: vendor._count.products,
  }));
}

export async function getPublicVendorBySlug(
  slug: string
): Promise<PublicVendorDetailDto> {
  const now = new Date();
  const activeLotFilter: Prisma.PerishableLotWhereInput = {
    expiresAt: { gt: now },
    stock: { gt: 0 },
  };

  const vendor = await prisma.vendor.findFirst({
    where: { slug, isActive: true },
    select: {
      id: true,
      slug: true,
      name: true,
      region: true,
      description: true,
      logoUrl: true,
      products: {
        where: {
          isActive: true,
          lots: { some: activeLotFilter },
        },
        include: buildProductInclude(activeLotFilter),
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!vendor) {
    throw Errors.notFound("Vendor not found");
  }

  return {
    id: vendor.id,
    slug: vendor.slug,
    name: vendor.name,
    region: vendor.region,
    description: vendor.description,
    logoUrl: vendor.logoUrl,
    products: vendor.products.map(mapPublicProduct),
  };
}

export async function getOwnVendorSummary(
  vendorId: string
): Promise<VendorSummaryDto> {
  const now = new Date();
  const threeDaysOut = new Date(now.getTime() + 3 * MS_PER_DAY);

  const [
    vendor,
    totalProducts,
    activeProducts,
    activeLots,
    expiringWithin3DaysLots,
    expiredLots,
    lowStockLots,
    pendingOrderItems,
  ] = await Promise.all([
    prisma.vendor.findUnique({
      where: { id: vendorId },
      select: {
        id: true,
        slug: true,
        name: true,
        region: true,
        description: true,
        logoUrl: true,
        isActive: true,
        createdAt: true,
      },
    }),
    prisma.product.count({ where: { vendorId } }),
    prisma.product.count({ where: { vendorId, isActive: true } }),
    prisma.perishableLot.count({
      where: { vendorId, expiresAt: { gt: now }, stock: { gt: 0 } },
    }),
    prisma.perishableLot.count({
      where: {
        vendorId,
        expiresAt: { gt: now, lte: threeDaysOut },
        stock: { gt: 0 },
      },
    }),
    prisma.perishableLot.count({
      where: { vendorId, expiresAt: { lte: now } },
    }),
    prisma.perishableLot.count({
      where: {
        vendorId,
        expiresAt: { gt: now },
        stock: { gt: 0, lte: LOW_STOCK_THRESHOLD },
      },
    }),
    prisma.orderItem.count({
      where: { vendorId, fulfillmentStatus: "PENDING" },
    }),
  ]);

  if (!vendor) {
    throw Errors.notFound("Vendor account not found");
  }

  return {
    vendor: {
      ...vendor,
      createdAt: vendor.createdAt.toISOString(),
    },
    stats: {
      totalProducts,
      activeProducts,
      activeLots,
      expiringWithin3DaysLots,
      expiredLots,
      lowStockLots,
      pendingOrderItems,
    },
  };
}

export async function updateOwnVendorProfile(
  vendorId: string,
  input: UpdateVendorProfileInput
) {
  const data: Prisma.VendorUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.region !== undefined) data.region = input.region;
  if (input.description !== undefined) data.description = input.description;
  if (input.logoUrl !== undefined) data.logoUrl = input.logoUrl;

  const updated = await prisma.vendor.update({
    where: { id: vendorId },
    data,
    select: {
      id: true,
      slug: true,
      name: true,
      region: true,
      description: true,
      logoUrl: true,
      isActive: true,
      updatedAt: true,
    },
  });

  return {
    ...updated,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function listOwnVendorStaff(
  vendorId: string
): Promise<VendorStaffMemberDto[]> {
  const staff = await prisma.user.findMany({
    where: { vendorId },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isDemo: true,
      createdAt: true,
    },
  });

  return staff.map((member) => ({
    ...member,
    createdAt: member.createdAt.toISOString(),
  }));
}