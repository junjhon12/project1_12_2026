"use client";

import {
  formatCents,
  ProductCategorySchema,
  SourcingTypeSchema,
} from "@provisions/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { PublicProduct, PublicVendor } from "@/lib/types";
import { useSession } from "./SessionProvider";

interface CatalogClientProps {
  initialProducts: PublicProduct[];
  vendors: PublicVendor[];
  totalCount: number;
}

const SOURCING_LABELS: Record<string, string> = {
  REGENERATIVE: "Regenerative",
  FARM_COLLECTED: "Farm-Collected",
  RARE_CUT: "Rare Cut",
};

export function CatalogClient({
  initialProducts,
  vendors,
  totalCount,
}: CatalogClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToCart } = useSession();

  const [searchInput, setSearchInput] = useState(searchParams.get("q") ?? "");
  const [addedLotId, setAddedLotId] = useState<string | null>(null);

  const currentCategory = searchParams.get("category") ?? "";
  const currentSourcing = searchParams.get("sourcingType") ?? "";
  const currentVendor = searchParams.get("vendorSlug") ?? "";
  const currentSort = searchParams.get("sort") ?? "newest";

  function updateQuery(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    }
    const qs = params.toString();
    router.push(qs ? `/?${qs}` : "/");
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    updateQuery({ q: searchInput.trim() });
  }

  return (
    <section aria-label="Marketplace catalog" className="space-y-6">
      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="lg:col-span-2">
          <label htmlFor="catalog-q" className="block text-xs font-semibold text-stone-700">
            Search cuts, Pokémon, or vendors
          </label>
          <div className="mt-1 flex gap-2">
            <input
              id="catalog-q"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="e.g., Moomoo, Veluza, Slowpoke"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
            >
              Search
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="catalog-category" className="block text-xs font-semibold text-stone-700">
            Category
          </label>
          <select
            id="catalog-category"
            value={currentCategory}
            onChange={(e) => updateQuery({ category: e.target.value })}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="">All categories</option>
            {ProductCategorySchema.options.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="catalog-sourcing" className="block text-xs font-semibold text-stone-700">
            Sourcing
          </label>
          <select
            id="catalog-sourcing"
            value={currentSourcing}
            onChange={(e) => updateQuery({ sourcingType: e.target.value })}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          >
            <option value="">All sourcing</option>
            {SourcingTypeSchema.options.map((src) => (
              <option key={src} value={src}>
                {SOURCING_LABELS[src] ?? src}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="catalog-sort" className="block text-xs font-semibold text-stone-700">
            Sort &amp; Vendor
          </label>
          <div className="mt-1 flex gap-2">
            <select
              aria-label="Vendor filter"
              value={currentVendor}
              onChange={(e) => updateQuery({ vendorSlug: e.target.value })}
              className="w-1/2 rounded-lg border border-stone-300 px-2 py-2 text-sm"
            >
              <option value="">All vendors</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.slug}>
                  {v.region}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort products"
              value={currentSort}
              onChange={(e) => updateQuery({ sort: e.target.value })}
              className="w-1/2 rounded-lg border border-stone-300 px-2 py-2 text-sm"
            >
              <option value="newest">Newest</option>
              <option value="expiring_soon">Expiring soon</option>
              <option value="price_asc">Price: Low–High</option>
              <option value="price_desc">Price: High–Low</option>
            </select>
          </div>
        </div>
      </form>

      <div className="flex items-center justify-between text-sm text-stone-600">
        <p>{totalCount} active lots available (expired lots auto-excluded)</p>
        {(currentCategory || currentSourcing || currentVendor || searchInput) && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              router.push("/");
            }}
            className="font-medium text-emerald-800 underline"
          >
            Reset filters
          </button>
        )}
      </div>

      {initialProducts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-stone-600">
          No active provisions match these filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {initialProducts.map((product) => {
            const primaryLot = product.lots[0];
            const isAdded = primaryLot && addedLotId === primaryLot.id;

            return (
              <article
                key={product.id}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                      {SOURCING_LABELS[product.sourcingType] ?? product.sourcingType}
                    </span>
                    <span className="text-xs font-medium text-stone-500">
                      {product.category}
                    </span>
                  </div>

                  <div className="my-3 flex items-center gap-3">
                    <img
                      src={product.pokemon.artworkUrl}
                      alt={product.pokemon.displayName}
                      className="h-16 w-16 rounded-lg bg-stone-100 object-contain p-1"
                    />
                    <div>
                      <h2 className="text-base font-bold text-stone-900">
                        {product.name}
                      </h2>
                      <p className="text-xs text-stone-600">
                        {product.vendor.name} · Source: {product.pokemon.displayName}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-stone-700">{product.description}</p>
                </div>

                <div className="mt-4 border-t border-stone-100 pt-3">
                  <div className="flex items-baseline justify-between">
                    <p className="text-base font-bold text-stone-900">
                      {formatCents(product.priceCents)}{" "}
                      <span className="text-xs font-normal text-stone-500">
                        {product.unitLabel}
                      </span>
                    </p>
                    <p className="text-xs font-medium text-stone-600">
                      {product.totalAvailableStock} in stock
                    </p>
                  </div>

                  {primaryLot ? (
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-xs text-stone-500">
                        Lot {primaryLot.lotCode} · Exp{" "}
                        {new Date(primaryLot.expiresAt).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart({
                            lotId: primaryLot.id,
                            lotCode: primaryLot.lotCode,
                            expiresAt: primaryLot.expiresAt,
                            maxStock: primaryLot.stock,
                            productId: product.id,
                            productName: product.name,
                            unitLabel: product.unitLabel,
                            priceCents: product.priceCents,
                            vendorName: product.vendor.name,
                            vendorSlug: product.vendor.slug,
                            artworkUrl: product.pokemon.artworkUrl,
                          });
                          setAddedLotId(primaryLot.id);
                        }}
                        className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                      >
                        {isAdded ? "Added ✓" : "Add to Cart"}
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs font-medium text-amber-800">
                      Currently sold out
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}