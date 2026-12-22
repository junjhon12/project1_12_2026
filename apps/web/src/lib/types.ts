import type {
  FulfillmentStatus,
  OrderStatus,
  ProductCategory,
  Role,
  SourcingType,
} from "@provisions/shared";

export interface UserVendorSummary {
  id: string;
  slug: string;
  name: string;
  region: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  isDemo: boolean;
  vendorId: string | null;
  vendor: UserVendorSummary | null;
}

export interface AuthResponseData {
  user: AuthUser;
  accessToken: string;
}

export interface PublicLot {
  id: string;
  lotCode: string;
  stock: number;
  harvestedAt: string;
  expiresAt: string;
}

export interface VendorLot extends PublicLot {
  isExpired: boolean;
}

export interface ProductPokemon {
  id: number;
  name: string;
  displayName: string;
  spriteUrl: string;
  artworkUrl: string;
  types: string[];
}

export interface ProductVendor {
  id: string;
  slug: string;
  name: string;
  region: string;
}

export interface PublicProduct {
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
  vendor: ProductVendor;
  pokemon: ProductPokemon;
  lots: PublicLot[];
}

export interface VendorProduct {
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
  pokemon: ProductPokemon;
  lots: VendorLot[];
}

export interface VendorLotWithProduct extends VendorLot {
  productId: string;
  product: {
    id: string;
    slug: string;
    name: string;
    unitLabel: string;
    isActive: boolean;
  };
}

export interface PublicVendor {
  id: string;
  slug: string;
  name: string;
  region: string;
  description: string;
  logoUrl: string | null;
  activeProductCount: number;
}

export interface VendorSummary {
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

export interface OrderItemSummary {
  id: string;
  orderId: string;
  vendorId: string;
  vendorName: string;
  vendorSlug: string;
  productId: string;
  productName: string;
  unitLabel: string;
  lotId: string;
  lotCode: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  fulfillmentStatus: FulfillmentStatus;
}

export interface OrderRecord {
  id: string;
  customerId: string;
  status: OrderStatus;
  totalCents: number;
  stripeSessionId: string | null;
  createdAt: string;
  items: OrderItemSummary[];
}

export interface CheckoutSessionResult {
  order: OrderRecord;
  checkoutUrl: string | null;
  stripeConfigured: boolean;
}

export interface VendorOrderItem extends OrderItemSummary {
  orderStatus: OrderStatus;
  customerName: string;
  createdAt: string;
}

export interface CartItem {
  lotId: string;
  lotCode: string;
  expiresAt: string;
  maxStock: number;
  productId: string;
  productName: string;
  unitLabel: string;
  priceCents: number;
  vendorName: string;
  vendorSlug: string;
  artworkUrl: string;
  quantity: number;
}