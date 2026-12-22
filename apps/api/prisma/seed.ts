import "dotenv/config";
import {
  PrismaClient,
  ProductCategory,
  Role,
  SourcingType,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "Password123!";
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * MS_PER_DAY);
}

interface SeedVendor {
  slug: string;
  name: string;
  region: string;
  description: string;
}

interface SeedPokemon {
  id: number;
  name: string;
  displayName: string;
  types: string[];
}

interface SeedProduct {
  vendorSlug: string;
  pokemonId: number;
  slug: string;
  name: string;
  description: string;
  category: ProductCategory;
  sourcingType: SourcingType;
  priceCents: number;
  unitLabel: string;
  lots: Array<{
    lotCode: string;
    stock: number;
    harvestedDaysAgo: number;
    expiresInDays: number;
  }>;
}

const VENDORS: SeedVendor[] = [
  {
    slug: "johto-moomoo-dairy",
    name: "Johto Moomoo Dairy",
    region: "Johto",
    description:
      "Pasture-raised Route 39 creamery producing cold-bottled Moomoo Milk, cultured butter, and raw wild honeycomb.",
  },
  {
    slug: "paldea-coastal-fisheries",
    name: "Paldea Coastal Fisheries",
    region: "Paldea",
    description:
      "Sustainable Levincia & Casseroya seafood cooperative specializing in regenerative cuts and cold-pressed Smoliv oil.",
  },
  {
    slug: "kanto-heritage-smokehouse",
    name: "Kanto Heritage Smokehouse",
    region: "Kanto",
    description:
      "Small-batch Azalea and Celadon charcuterie house crafting oak-smoked tails and heritage poultry cuts.",
  },
];

const POKEMON_CACHE: SeedPokemon[] = [
  { id: 79, name: "slowpoke", displayName: "Slowpoke", types: ["water", "psychic"] },
  { id: 83, name: "farfetchd", displayName: "Farfetch'd", types: ["normal", "flying"] },
  { id: 241, name: "miltank", displayName: "Miltank", types: ["normal"] },
  { id: 415, name: "combee", displayName: "Combee", types: ["bug", "flying"] },
  { id: 692, name: "clauncher", displayName: "Clauncher", types: ["water"] },
  { id: 928, name: "smoliv", displayName: "Smoliv", types: ["grass", "normal"] },
  { id: 950, name: "klawf", displayName: "Klawf", types: ["rock"] },
  { id: 976, name: "veluza", displayName: "Veluza", types: ["water", "psychic"] },
];

const PRODUCTS: SeedProduct[] = [
  {
    vendorSlug: "johto-moomoo-dairy",
    pokemonId: 241,
    slug: "moomoo-milk-1l",
    name: "Moomoo Milk",
    description:
      "Rich, sweet whole milk bottled at dawn on Route 39. Gently pasteurized to preserve full creamtop texture.",
    category: ProductCategory.DAIRY,
    sourcingType: SourcingType.FARM_COLLECTED,
    priceCents: 850,
    unitLabel: "per 1L bottle",
    lots: [
      { lotCode: "JMD-MM-001", stock: 32, harvestedDaysAgo: 1, expiresInDays: 7 },
      { lotCode: "JMD-MM-EXP", stock: 10, harvestedDaysAgo: 10, expiresInDays: -2 },
    ],
  },
  {
    vendorSlug: "johto-moomoo-dairy",
    pokemonId: 241,
    slug: "cultured-moomoo-butter",
    name: "Cultured Moomoo Butter",
    description:
      "Slow-churned salted butter with a bright tangy finish, wrapped in parchment for baking and searing.",
    category: ProductCategory.DAIRY,
    sourcingType: SourcingType.FARM_COLLECTED,
    priceCents: 1200,
    unitLabel: "per 250g block",
    lots: [
      { lotCode: "JMD-CMB-001", stock: 24, harvestedDaysAgo: 2, expiresInDays: 21 },
    ],
  },
  {
    vendorSlug: "johto-moomoo-dairy",
    pokemonId: 415,
    slug: "wild-combee-honeycomb",
    name: "Wild Combee Honeycomb",
    description:
      "Unfiltered hexagonal comb harvested from clover meadows. Floral aroma with crisp wax cells.",
    category: ProductCategory.BYPRODUCT,
    sourcingType: SourcingType.FARM_COLLECTED,
    priceCents: 1850,
    unitLabel: "per 300g jar",
    lots: [
      { lotCode: "JMD-WCH-001", stock: 18, harvestedDaysAgo: 5, expiresInDays: 180 },
    ],
  },
  {
    vendorSlug: "paldea-coastal-fisheries",
    pokemonId: 976,
    slug: "veluza-sashimi-fillets",
    name: "Veluza Fillets",
    description:
      "Naturally shed, ultra-clean white fillets from Casseroya Lake. Mild, buttery flavor ideal for crudo or pan-searing.",
    category: ProductCategory.SEAFOOD,
    sourcingType: SourcingType.REGENERATIVE,
    priceCents: 3400,
    unitLabel: "per 400g pack",
    lots: [
      { lotCode: "PCF-VF-001", stock: 15, harvestedDaysAgo: 1, expiresInDays: 4 },
      { lotCode: "PCF-VF-EXP", stock: 6, harvestedDaysAgo: 7, expiresInDays: -1 },
    ],
  },
  {
    vendorSlug: "paldea-coastal-fisheries",
    pokemonId: 950,
    slug: "steamed-klawf-sticks",
    name: "Klawf Sticks",
    description:
      "Sweet, flaky crustacean meat harvested from naturally molted shells. Ready for sandwiches, rolls, or drawn butter.",
    category: ProductCategory.SEAFOOD,
    sourcingType: SourcingType.REGENERATIVE,
    priceCents: 2200,
    unitLabel: "per 250g bundle",
    lots: [
      { lotCode: "PCF-KS-001", stock: 28, harvestedDaysAgo: 1, expiresInDays: 5 },
    ],
  },
  {
    vendorSlug: "paldea-coastal-fisheries",
    pokemonId: 692,
    slug: "sweet-clauncher-claws",
    name: "Clauncher Claws",
    description:
      "Plump, naturally dropped claws prized across Galar and Paldea for their lobster-like sweetness.",
    category: ProductCategory.SEAFOOD,
    sourcingType: SourcingType.REGENERATIVE,
    priceCents: 2800,
    unitLabel: "per 350g pack",
    lots: [
      { lotCode: "PCF-CC-001", stock: 12, harvestedDaysAgo: 1, expiresInDays: 4 },
    ],
  },
  {
    vendorSlug: "paldea-coastal-fisheries",
    pokemonId: 928,
    slug: "cold-pressed-smoliv-oil",
    name: "Cold-Pressed Smoliv Oil",
    description:
      "Single-origin finishing oil with a peppery, grassy bite. Pressed within hours of collection.",
    category: ProductCategory.OIL,
    sourcingType: SourcingType.FARM_COLLECTED,
    priceCents: 2600,
    unitLabel: "per 500ml bottle",
    lots: [
      { lotCode: "PCF-SO-001", stock: 40, harvestedDaysAgo: 3, expiresInDays: 120 },
    ],
  },
  {
    vendorSlug: "kanto-heritage-smokehouse",
    pokemonId: 79,
    slug: "smoked-slowpoke-tail",
    name: "Smoked Slowpoke Tail",
    description:
      "Ethically gathered, naturally shed tails cured in sea salt and cold-smoked over white oak. Rich, savory umami.",
    category: ProductCategory.MEAT,
    sourcingType: SourcingType.REGENERATIVE,
    priceCents: 4500,
    unitLabel: "per 300g tail",
    lots: [
      { lotCode: "KHS-ST-001", stock: 9, harvestedDaysAgo: 2, expiresInDays: 14 },
    ],
  },
  {
    vendorSlug: "kanto-heritage-smokehouse",
    pokemonId: 83,
    slug: "leek-brined-farfetchd-breast",
    name: "Leek-Brined Farfetch'd Breast",
    description:
      "Limited seasonal allocation brined with wild green leeks and cracked black pepper. Deeply flavorful roast cut.",
    category: ProductCategory.MEAT,
    sourcingType: SourcingType.RARE_CUT,
    priceCents: 3800,
    unitLabel: "per 400g cut",
    lots: [
      { lotCode: "KHS-FB-001", stock: 6, harvestedDaysAgo: 1, expiresInDays: 5 },
    ],
  },
];

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Seed Vendors
  const vendorBySlug = new Map<string, string>();
  for (const v of VENDORS) {
    const vendor = await prisma.vendor.upsert({
      where: { slug: v.slug },
      update: {
        name: v.name,
        region: v.region,
        description: v.description,
        isActive: true,
      },
      create: v,
    });
    vendorBySlug.set(vendor.slug, vendor.id);
  }

  const johtoId = vendorBySlug.get("johto-moomoo-dairy");
  const paldeaId = vendorBySlug.get("paldea-coastal-fisheries");
  const kantoId = vendorBySlug.get("kanto-heritage-smokehouse");

  if (!johtoId || !paldeaId || !kantoId) {
    throw new Error("Failed to resolve seeded vendor IDs");
  }

  // 2. Seed Users (Guest Demo accounts + cross-tenant vendor admins)
  const usersToSeed: Array<{
    email: string;
    name: string;
    role: Role;
    isDemo: boolean;
    vendorId: string | null;
  }> = [
    {
      email: "demo.customer@provisions.dev",
      name: "Demo Shopper",
      role: Role.CUSTOMER,
      isDemo: true,
      vendorId: null,
    },
    {
      email: "demo.admin@provisions.dev",
      name: "Whitney (Johto Owner)",
      role: Role.ADMIN,
      isDemo: true,
      vendorId: johtoId,
    },
    {
      email: "demo.member@provisions.dev",
      name: "Ethan (Johto Packer)",
      role: Role.MEMBER,
      isDemo: true,
      vendorId: johtoId,
    },
    {
      email: "paldea.admin@provisions.dev",
      name: "Kofu (Paldea Owner)",
      role: Role.ADMIN,
      isDemo: false,
      vendorId: paldeaId,
    },
    {
      email: "kanto.admin@provisions.dev",
      name: "Kurt (Kanto Owner)",
      role: Role.ADMIN,
      isDemo: false,
      vendorId: kantoId,
    },
  ];

  for (const u of usersToSeed) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        role: u.role,
        isDemo: u.isDemo,
        vendorId: u.vendorId,
      },
      create: {
        email: u.email,
        passwordHash,
        name: u.name,
        role: u.role,
        isDemo: u.isDemo,
        vendorId: u.vendorId,
      },
    });
  }

  // 3. Seed Cached PokéAPI v2 Metadata
  for (const p of POKEMON_CACHE) {
    const spriteUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.id}.png`;
    const artworkUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png`;

    await prisma.pokemonMetadata.upsert({
      where: { id: p.id },
      update: {
        name: p.name,
        displayName: p.displayName,
        spriteUrl,
        artworkUrl,
        types: p.types,
      },
      create: {
        id: p.id,
        name: p.name,
        displayName: p.displayName,
        spriteUrl,
        artworkUrl,
        types: p.types,
      },
    });
  }

  // 4. Seed Products & Perishable Lots
  for (const prod of PRODUCTS) {
    const vendorId = vendorBySlug.get(prod.vendorSlug);
    if (!vendorId) {
      throw new Error(`Missing vendor for slug: ${prod.vendorSlug}`);
    }

    const product = await prisma.product.upsert({
      where: {
        vendorId_slug: {
          vendorId,
          slug: prod.slug,
        },
      },
      update: {
        name: prod.name,
        description: prod.description,
        category: prod.category,
        sourcingType: prod.sourcingType,
        priceCents: prod.priceCents,
        unitLabel: prod.unitLabel,
        pokemonId: prod.pokemonId,
        isActive: true,
      },
      create: {
        vendorId,
        pokemonId: prod.pokemonId,
        slug: prod.slug,
        name: prod.name,
        description: prod.description,
        category: prod.category,
        sourcingType: prod.sourcingType,
        priceCents: prod.priceCents,
        unitLabel: prod.unitLabel,
      },
    });

    for (const lot of prod.lots) {
      await prisma.perishableLot.upsert({
        where: {
          vendorId_lotCode: {
            vendorId,
            lotCode: lot.lotCode,
          },
        },
        update: {
          stock: lot.stock,
          harvestedAt: daysFromNow(-lot.harvestedDaysAgo),
          expiresAt: daysFromNow(lot.expiresInDays),
        },
        create: {
          productId: product.id,
          vendorId,
          lotCode: lot.lotCode,
          stock: lot.stock,
          harvestedAt: daysFromNow(-lot.harvestedDaysAgo),
          expiresAt: daysFromNow(lot.expiresInDays),
        },
      });
    }
  }

  console.log(
    `Seeded ${VENDORS.length} vendors, ${usersToSeed.length} users, ${POKEMON_CACHE.length} Pokémon cache entries, and ${PRODUCTS.length} products.`
  );
}

main()
  .catch((err: unknown) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });