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
    <section aria-label="Marketplace catalog" className="space-y-5 sm:space-y-6">
      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="sm:col-span-2 lg:col-span-2">
          <label
            htmlFor="catalog-q"
            className="block text-xs font-semibold text-stone-700"
          >
            Search cuts, Pokémon, or vendors
          </label>
          <div className="mt-1 flex gap-2">
            <input
              id="catalog-q"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="e.g., Moomoo, Veluza, Slowpoke"
              className="min-h-[44px] w-full rounded-lg border border-stone-300 px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 sm:text-sm"
            />
            <button
              type="submit"
              className="min-h-[44px] shrink-0 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
            >
              Search
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="catalog-category"
            className="block text-xs font-semibold text-stone-700"
          >
            Category
          </label>
          <select
            id="catalog-category"
            value={currentCategory}
            onChange={(e) => updateQuery({ category: e.target.value })}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 sm:text-sm"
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
          <label
            htmlFor="catalog-sourcing"
            className="block text-xs font-semibold text-stone-700"
          >
            Sourcing
          </label>
          <select
            id="catalog-sourcing"
            value={currentSourcing}
            onChange={(e) => updateQuery({ sourcingType: e.target.value })}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 sm:text-sm"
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
          <label
            htmlFor="catalog-vendor"
            className="block text-xs font-semibold text-stone-700"
          >
            Vendor
          </label>
          <select
            id="catalog-vendor"
            value={currentVendor}
            onChange={(e) => updateQuery({ vendorSlug: e.target.value })}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 sm:text-sm"
          >
            <option value="">All vendors</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.slug}>
                {v.region}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="catalog-sort"
            className="block text-xs font-semibold text-stone-700"
          >
            Sort
          </label>
          <select
            id="catalog-sort"
            value={currentSort}
            onChange={(e) => updateQuery({ sort: e.target.value })}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 sm:text-sm"
          >
            <option value="newest">Newest</option>
            <option value="expiring_soon">Expiring soon</option>
            <option value="price_asc">Price: Low–High</option>
            <option value="price_desc">Price: High–Low</option>
          </select>
        </div>
      </form>
      {/* Active filter summary & removable chips */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-stone-600">
          <p className="tabular-nums">
            <span className="font-semibold text-stone-900">{totalCount}</span>{" "}
            active {totalCount === 1 ? "lot" : "lots"} available
            <span className="hidden sm:inline">
              {" "}
              (expired lots auto-excluded)
            </span>
          </p>

          {(currentCategory ||
            currentSourcing ||
            currentVendor ||
            searchInput ||
            (currentSort && currentSort !== "newest")) && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push("/");
              }}
              className="min-h-[40px] rounded-lg px-2.5 text-sm font-medium text-emerald-800 underline hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 sm:min-h-[32px] sm:text-xs"
            >
              Reset all
            </button>
          )}
        </div>

        {(currentCategory ||
          currentSourcing ||
          currentVendor ||
          searchParams.get("q") ||
          (currentSort && currentSort !== "newest")) && (
          <div
            aria-label="Active filters"
            className="flex flex-wrap items-center gap-2"
          >
            {searchParams.get("q") && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  updateQuery({ q: "" });
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <span>Search: &ldquo;{searchParams.get("q")}&rdquo;</span>
                <span aria-hidden="true" className="text-emerald-700">
                  ×
                </span>
                <span className="sr-only">Remove search filter</span>
              </button>
            )}

            {currentCategory && (
              <button
                type="button"
                onClick={() => updateQuery({ category: "" })}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <span>Category: {currentCategory}</span>
                <span aria-hidden="true" className="text-emerald-700">
                  ×
                </span>
                <span className="sr-only">Remove category filter</span>
              </button>
            )}

            {currentSourcing && (
              <button
                type="button"
                onClick={() => updateQuery({ sourcingType: "" })}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <span>
                  Sourcing: {SOURCING_LABELS[currentSourcing] ?? currentSourcing}
                </span>
                <span aria-hidden="true" className="text-emerald-700">
                  ×
                </span>
                <span className="sr-only">Remove sourcing filter</span>
              </button>
            )}

            {currentVendor && (
              <button
                type="button"
                onClick={() => updateQuery({ vendorSlug: "" })}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <span>
                  Vendor:{" "}
                  {vendors.find((v) => v.slug === currentVendor)?.region ??
                    currentVendor}
                </span>
                <span aria-hidden="true" className="text-emerald-700">
                  ×
                </span>
                <span className="sr-only">Remove vendor filter</span>
              </button>
            )}

            {currentSort && currentSort !== "newest" && (
              <button
                type="button"
                onClick={() => updateQuery({ sort: "" })}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-stone-200 bg-stone-100 px-3 py-1 text-xs font-medium text-stone-800 hover:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                <span>
                  Sort:{" "}
                  {currentSort === "expiring_soon"
                    ? "Expiring soon"
                    : currentSort === "price_asc"
                      ? "Price: Low–High"
                      : "Price: High–Low"}
                </span>
                <span aria-hidden="true" className="text-stone-500">
                  ×
                </span>
                <span className="sr-only">Reset sort order</span>
              </button>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-stone-600">
        <p>{totalCount} active lots available (expired lots auto-excluded)</p>
        {(currentCategory || currentSourcing || currentVendor || searchInput) && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              router.push("/");
            }}
            className="min-h-[44px] px-2 font-medium text-emerald-800 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {initialProducts.map((product) => {
            const primaryLot = product.lots[0];
            const isAdded = primaryLot && addedLotId === primaryLot.id;

            return (
              <article
                key={product.id}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                      {SOURCING_LABELS[product.sourcingType] ??
                        product.sourcingType}
                    </span>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">
                      {product.category}
                    </span>
                  </div>

                  <div className="my-3 flex items-center gap-3">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-stone-100 p-1.5">
                      <img
                        src={product.pokemon.artworkUrl}
                        alt={product.pokemon.displayName}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold leading-snug text-stone-900">
                        {product.name}
                      </h2>
                      <p className="text-xs text-stone-600">
                        {product.vendor.name} · Source:{" "}
                        {product.pokemon.displayName}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-stone-700">
                    {product.description}
                  </p>
                </div>

                <div className="mt-4 border-t border-stone-100 pt-3">
                  <div className="flex items-baseline justify-between gap-2">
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
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
                        className="min-h-[44px] w-full rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 sm:min-h-[36px] sm:w-auto sm:px-3 sm:py-1.5 sm:text-xs"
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