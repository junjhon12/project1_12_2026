import {
  ProductCategory as PrismaProductCategory,
  SourcingType as PrismaSourcingType,
  type Prisma,
} from "@prisma/client";
import type {
  CatalogQueryInput,
  CreatePerishableLotInput,
  CreateProductInput,
  PaginationMeta,
  ProductCategory,
  SourcingType,
  UpdateLotStockInput,
  UpdateProductInput,
} from "@provisions/shared";
import { Errors } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { getOrFetchPokemonMetadata } from "./pokeapi.service.js";

const CATEGORY_MAP: Record<ProductCategory, PrismaProductCategory> = {
  MEAT: PrismaProductCategory.MEAT,
  DAIRY: PrismaProductCategory.DAIRY,
  OIL: PrismaProductCategory.OIL,
  SEAFOOD: PrismaProductCategory.SEAFOOD,
  BYPRODUCT: PrismaProductCategory.BYPRODUCT,
};

const SOURCING_MAP: Record<SourcingType, PrismaSourcingType> = {
  REGENERATIVE: PrismaSourcingType.REGENERATIVE,
  FARM_COLLECTED: PrismaSourcingType.FARM_COLLECTED,
  RARE_CUT: PrismaSourcingType.RARE_CUT,
};

export interface PublicLotDto {
  id: string;
  lotCode: string;
  stock: number;
  harvestedAt: string;
  expiresAt: string;
}

export interface VendorLotDto extends PublicLotDto {
  isExpired: boolean;
}

export interface ProductVendorDto {
  id: string;
  slug: string;
  name: string;
  region: string;
}

export interface ProductPokemonDto {
  id: number;
  name: string;
  displayName: string;
  spriteUrl: string;
  artworkUrl: string;
  types: string[];
}

export interface PublicProductDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: ProductCategory;
  sourcingType: SourcingType;
  priceCents: number;
  unitLabel: string;
  totalAvailableStock: number;
  nextExpiresAt: string | null;
  vendor: ProductVendorDto;
  pokemon: ProductPokemonDto;
  lots: PublicLotDto[];
}

export interface VendorProductDto {
  id: string;
  vendorId: string;
  slug: string;
  name: string;
  description: string;
  category: ProductCategory;
  sourcingType: SourcingType;
  priceCents: number;
  unitLabel: string;
  isActive: boolean;
  totalAvailableStock: number;
  createdAt: string;
  updatedAt: string;
  pokemon: ProductPokemonDto;
  lots: VendorLotDto[];
}

export interface VendorLotWithProductDto extends VendorLotDto {
  productId: string;
  product: {
    id: string;
    slug: string;
    name: string;
    unitLabel: string;
    isActive: boolean;
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function buildProductInclude(
  lotWhere: Prisma.PerishableLotWhereInput = {}
) {
  return {
    vendor: {
      select: { id: true, slug: true, name: true, region: true },
    },
    pokemon: {
      select: {
        id: true,
        name: true,
        displayName: true,
        spriteUrl: true,
        artworkUrl: true,
        types: true,
      },
    },
    lots: {
      where: lotWhere,
      orderBy: { expiresAt: "asc" as const },
      select: {
        id: true,
        lotCode: true,
        stock: true,
        harvestedAt: true,
        expiresAt: true,
      },
    },
  } satisfies Prisma.ProductInclude;
}

type LoadedProduct = Prisma.ProductGetPayload<{
  include: ReturnType<typeof buildProductInclude>;
}>;

export function mapPublicProduct(product: LoadedProduct): PublicProductDto {
  const firstLot = product.lots[0];
  const lots: PublicLotDto[] = product.lots.map((lot) => ({
    id: lot.id,
    lotCode: lot.lotCode,
    stock: lot.stock,
    harvestedAt: lot.harvestedAt.toISOString(),
    expiresAt: lot.expiresAt.toISOString(),
  }));

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    category: product.category,
    sourcingType: product.sourcingType,
    priceCents: product.priceCents,
    unitLabel: product.unitLabel,
    totalAvailableStock: lots.reduce((sum, lot) => sum + lot.stock, 0),
    nextExpiresAt: firstLot ? firstLot.expiresAt.toISOString() : null,
    vendor: product.vendor,
    pokemon: product.pokemon,
    lots,
  };
}

function mapVendorProduct(
  product: LoadedProduct,
  now: Date
): VendorProductDto {
  const nowMs = now.getTime();
  const lots: VendorLotDto[] = product.lots.map((lot) => ({
    id: lot.id,
    lotCode: lot.lotCode,
    stock: lot.stock,
    harvestedAt: lot.harvestedAt.toISOString(),
    expiresAt: lot.expiresAt.toISOString(),
    isExpired: lot.expiresAt.getTime() <= nowMs,
  }));

  return {
    id: product.id,
    vendorId: product.vendorId,
    slug: product.slug,
    name: product.name,
    description: product.description,
    category: product.category,
    sourcingType: product.sourcingType,
    priceCents: product.priceCents,
    unitLabel: product.unitLabel,
    isActive: product.isActive,
    totalAvailableStock: lots
      .filter((lot) => !lot.isExpired)
      .reduce((sum, lot) => sum + lot.stock, 0),
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
    pokemon: product.pokemon,
    lots,
  };
}

function buildOrderBy(
  sort: CatalogQueryInput["sort"]
): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price_asc":
      return [{ priceCents: "asc" }, { createdAt: "desc" }];
    case "price_desc":
      return [{ priceCents: "desc" }, { createdAt: "desc" }];
    case "newest":
    case "expiring_soon":
      return [{ createdAt: "desc" }];
  }
}

export async function listPublicProducts(
  query: CatalogQueryInput
): Promise<{ items: PublicProductDto[]; meta: PaginationMeta }> {
  if (
    query.minPriceCents !== undefined &&
    query.maxPriceCents !== undefined &&
    query.minPriceCents > query.maxPriceCents
  ) {
    throw Errors.validation("minPriceCents cannot exceed maxPriceCents", [
      {
        path: "query.minPriceCents",
        message: "Must be less than or equal to maxPriceCents",
      },
    ]);
  }

  const now = new Date();
  const activeLotFilter: Prisma.PerishableLotWhereInput = {
    expiresAt: { gt: now },
    stock: { gt: 0 },
  };

  const productWhere: Prisma.ProductWhereInput = {
    isActive: true,
    vendor: {
      isActive: true,
      ...(query.vendorSlug ? { slug: query.vendorSlug } : {}),
    },
    lots: {
      some: activeLotFilter,
    },
  };

  if (query.category !== undefined) {
    productWhere.category = CATEGORY_MAP[query.category];
  }

  if (query.sourcingType !== undefined) {
    productWhere.sourcingType = SOURCING_MAP[query.sourcingType];
  }

  if (
    query.minPriceCents !== undefined ||
    query.maxPriceCents !== undefined
  ) {
    productWhere.priceCents = {
      ...(query.minPriceCents !== undefined
        ? { gte: query.minPriceCents }
        : {}),
      ...(query.maxPriceCents !== undefined
        ? { lte: query.maxPriceCents }
        : {}),
    };
  }

  if (query.q !== undefined && query.q.length > 0) {
    productWhere.OR = [
      { name: { contains: query.q, mode: "insensitive" } },
      { description: { contains: query.q, mode: "insensitive" } },
      { pokemon: { displayName: { contains: query.q, mode: "insensitive" } } },
      { vendor: { name: { contains: query.q, mode: "insensitive" } } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const include = buildProductInclude(activeLotFilter);
  const total = await prisma.product.count({ where: productWhere });

  let products: LoadedProduct[] = [];

  if (query.sort === "expiring_soon") {
    const grouped = await prisma.perishableLot.groupBy({
      by: ["productId"],
      where: {
        ...activeLotFilter,
        product: productWhere,
      },
      _min: { expiresAt: true },
      orderBy: { _min: { expiresAt: "asc" } },
      skip,
      take: query.limit,
    });

    const orderedIds = grouped.map((entry) => entry.productId);
    if (orderedIds.length > 0) {
      const rows = await prisma.product.findMany({
        where: { id: { in: orderedIds } },
        include,
      });
      const byId = new Map(rows.map((row) => [row.id, row]));
      products = orderedIds
        .map((id) => byId.get(id))
        .filter((row): row is LoadedProduct => row !== undefined);
    }
  } else {
    products = await prisma.product.findMany({
      where: productWhere,
      include,
      orderBy: buildOrderBy(query.sort),
      skip,
      take: query.limit,
    });
  }

  return {
    items: products.map(mapPublicProduct),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getPublicProductById(
  productId: string
): Promise<PublicProductDto> {
  const now = new Date();
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      isActive: true,
      vendor: { isActive: true },
    },
    include: buildProductInclude({
      expiresAt: { gt: now },
      stock: { gt: 0 },
    }),
  });

  if (!product) {
    throw Errors.notFound("Product not found");
  }

  return mapPublicProduct(product);
}

export async function listVendorProducts(
  vendorId: string
): Promise<VendorProductDto[]> {
  const now = new Date();
  const products = await prisma.product.findMany({
    where: { vendorId },
    include: buildProductInclude(),
    orderBy: { createdAt: "desc" },
  });

  return products.map((product) => mapVendorProduct(product, now));
}

async function generateUniqueProductSlug(
  vendorId: string,
  name: string
): Promise<string> {
  const baseSlug = slugify(name) || "product";
  const existing = await prisma.product.findUnique({
    where: { vendorId_slug: { vendorId, slug: baseSlug } },
    select: { id: true },
  });

  if (!existing) {
    return baseSlug;
  }

  const suffix = Math.random().toString(36).slice(2, 6);
  return `${baseSlug}-${suffix}`;
}

export async function createVendorProduct(
  vendorId: string,
  input: CreateProductInput
): Promise<VendorProductDto> {
  const metadata = await getOrFetchPokemonMetadata(input.pokemonId);
  const slug = await generateUniqueProductSlug(vendorId, input.name);

  const created = await prisma.product.create({
    data: {
      vendorId,
      pokemonId: metadata.id,
      slug,
      name: input.name,
      description: input.description,
      category: CATEGORY_MAP[input.category],
      sourcingType: SOURCING_MAP[input.sourcingType],
      priceCents: input.priceCents,
      unitLabel: input.unitLabel,
    },
    include: buildProductInclude(),
  });

  return mapVendorProduct(created, new Date());
}

export async function updateVendorProduct(
  vendorId: string,
  productId: string,
  input: UpdateProductInput
): Promise<VendorProductDto> {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, vendorId: true, pokemonId: true },
  });

  if (!existing) {
    throw Errors.notFound("Product not found");
  }

  if (existing.vendorId !== vendorId) {
    throw Errors.forbidden("Cross-vendor access is not permitted");
  }

  const data: Prisma.ProductUncheckedUpdateInput = {};

  if (input.pokemonId !== undefined && input.pokemonId !== existing.pokemonId) {
    const metadata = await getOrFetchPokemonMetadata(input.pokemonId);
    data.pokemonId = metadata.id;
  }
  if (input.name !== undefined) data.name = input.name;
  if (input.description !== undefined) data.description = input.description;
  if (input.category !== undefined) {
    data.category = CATEGORY_MAP[input.category];
  }
  if (input.sourcingType !== undefined) {
    data.sourcingType = SOURCING_MAP[input.sourcingType];
  }
  if (input.priceCents !== undefined) data.priceCents = input.priceCents;
  if (input.unitLabel !== undefined) data.unitLabel = input.unitLabel;
  if (input.isActive !== undefined) data.isActive = input.isActive;

  const updated = await prisma.product.update({
    where: { id: productId },
    data,
    include: buildProductInclude(),
  });

  return mapVendorProduct(updated, new Date());
}

export async function archiveVendorProduct(
  vendorId: string,
  productId: string
): Promise<VendorProductDto> {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, vendorId: true },
  });

  if (!existing) {
    throw Errors.notFound("Product not found");
  }

  if (existing.vendorId !== vendorId) {
    throw Errors.forbidden("Cross-vendor access is not permitted");
  }

  const archived = await prisma.product.update({
    where: { id: productId },
    data: { isActive: false },
    include: buildProductInclude(),
  });

  return mapVendorProduct(archived, new Date());
}

export async function listVendorLots(
  vendorId: string
): Promise<VendorLotWithProductDto[]> {
  const nowMs = Date.now();
  const lots = await prisma.perishableLot.findMany({
    where: { vendorId },
    orderBy: { expiresAt: "asc" },
    select: {
      id: true,
      productId: true,
      lotCode: true,
      stock: true,
      harvestedAt: true,
      expiresAt: true,
      product: {
        select: {
          id: true,
          slug: true,
          name: true,
          unitLabel: true,
          isActive: true,
        },
      },
    },
  });

  return lots.map((lot) => ({
    id: lot.id,
    productId: lot.productId,
    lotCode: lot.lotCode,
    stock: lot.stock,
    harvestedAt: lot.harvestedAt.toISOString(),
    expiresAt: lot.expiresAt.toISOString(),
    isExpired: lot.expiresAt.getTime() <= nowMs,
    product: lot.product,
  }));
}

export async function createVendorLot(
  vendorId: string,
  input: CreatePerishableLotInput
): Promise<VendorLotWithProductDto> {
  const product = await prisma.product.findUnique({
    where: { id: input.productId },
    select: { id: true, vendorId: true },
  });

  if (!product) {
    throw Errors.notFound("Product not found");
  }

  if (product.vendorId !== vendorId) {
    throw Errors.forbidden("Cross-vendor access is not permitted");
  }

  const created = await prisma.perishableLot.create({
    data: {
      productId: product.id,
      vendorId,
      lotCode: input.lotCode,
      stock: input.stock,
      harvestedAt: new Date(input.harvestedAt),
      expiresAt: new Date(input.expiresAt),
    },
    select: {
      id: true,
      productId: true,
      lotCode: true,
      stock: true,
      harvestedAt: true,
      expiresAt: true,
      product: {
        select: {
          id: true,
          slug: true,
          name: true,
          unitLabel: true,
          isActive: true,
        },
      },
    },
  });

  return {
    id: created.id,
    productId: created.productId,
    lotCode: created.lotCode,
    stock: created.stock,
    harvestedAt: created.harvestedAt.toISOString(),
    expiresAt: created.expiresAt.toISOString(),
    isExpired: created.expiresAt.getTime() <= Date.now(),
    product: created.product,
  };
}

export async function updateVendorLotStock(
  vendorId: string,
  lotId: string,
  input: UpdateLotStockInput
): Promise<VendorLotWithProductDto> {
  const existing = await prisma.perishableLot.findUnique({
    where: { id: lotId },
    select: { id: true, vendorId: true },
  });

  if (!existing) {
    throw Errors.notFound("Perishable lot not found");
  }

  if (existing.vendorId !== vendorId) {
    throw Errors.forbidden("Cross-vendor access is not permitted");
  }

  const updated = await prisma.perishableLot.update({
    where: { id: lotId },
    data: { stock: input.stock },
    select: {
      id: true,
      productId: true,
      lotCode: true,
      stock: true,
      harvestedAt: true,
      expiresAt: true,
      product: {
        select: {
          id: true,
          slug: true,
          name: true,
          unitLabel: true,
          isActive: true,
        },
      },
    },
  });

  return {
    id: updated.id,
    productId: updated.productId,
    lotCode: updated.lotCode,
    stock: updated.stock,
    harvestedAt: updated.harvestedAt.toISOString(),
    expiresAt: updated.expiresAt.toISOString(),
    isExpired: updated.expiresAt.getTime() <= Date.now(),
    product: updated.product,
  };
}