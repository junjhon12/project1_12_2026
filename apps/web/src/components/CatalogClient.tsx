"use client";

import {
  formatCents,
  ProductCategorySchema,
  SourcingTypeSchema,
} from "@provisions/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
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

const SORT_LABELS: Record<string, string> = {
  expiring_soon: "Expiring soon",
  price_asc: "Price: Low–High",
  price_desc: "Price: High–Low",
};

export function CatalogClient({
  initialProducts,
  vendors,
  totalCount,
}: CatalogClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToCart } = useSession();

  const currentQuery = searchParams.get("q") ?? "";
  const currentCategory = searchParams.get("category") ?? "";
  const currentSourcing = searchParams.get("sourcingType") ?? "";
  const currentVendor = searchParams.get("vendorSlug") ?? "";
  const currentSort = searchParams.get("sort") ?? "newest";

  const [searchInput, setSearchInput] = useState(currentQuery);
  const [addedLotId, setAddedLotId] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(currentQuery);
  }, [currentQuery]);

  const hasActiveFilters = Boolean(
    currentQuery ||
      currentCategory ||
      currentSourcing ||
      currentVendor ||
      (currentSort && currentSort !== "newest")
  );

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
        className="ds-frame grid grid-cols-1 gap-3 bg-[#fffdf7] p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="sm:col-span-2 lg:col-span-2">
          <label
            htmlFor="catalog-q"
            className="block font-ds-mono text-[11px] font-bold uppercase tracking-wider text-[#2b3440]"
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
              className="ds-well min-h-[44px] w-full bg-[#f8f4e8] px-3 py-2 text-base text-[#182026] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6f4e] sm:text-sm"
            />
            <button
              type="submit"
              className="ds-btn min-h-[44px] shrink-0 bg-[#2f6f4e] px-4 py-2 text-sm font-bold text-white hover:bg-[#25593e]"
            >
              Search
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="catalog-category"
            className="block font-ds-mono text-[11px] font-bold uppercase tracking-wider text-[#2b3440]"
          >
            Category
          </label>
          <select
            id="catalog-category"
            value={currentCategory}
            onChange={(e) => updateQuery({ category: e.target.value })}
            className="ds-well mt-1 min-h-[44px] w-full bg-[#f8f4e8] px-3 py-2 text-base text-[#182026] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6f4e] sm:text-sm"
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
            className="block font-ds-mono text-[11px] font-bold uppercase tracking-wider text-[#2b3440]"
          >
            Sourcing
          </label>
          <select
            id="catalog-sourcing"
            value={currentSourcing}
            onChange={(e) => updateQuery({ sourcingType: e.target.value })}
            className="ds-well mt-1 min-h-[44px] w-full bg-[#f8f4e8] px-3 py-2 text-base text-[#182026] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6f4e] sm:text-sm"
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
            className="block font-ds-mono text-[11px] font-bold uppercase tracking-wider text-[#2b3440]"
          >
            Vendor
          </label>
          <select
            id="catalog-vendor"
            value={currentVendor}
            onChange={(e) => updateQuery({ vendorSlug: e.target.value })}
            className="ds-well mt-1 min-h-[44px] w-full bg-[#f8f4e8] px-3 py-2 text-base text-[#182026] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6f4e] sm:text-sm"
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
            className="block font-ds-mono text-[11px] font-bold uppercase tracking-wider text-[#2b3440]"
          >
            Sort
          </label>
          <select
            id="catalog-sort"
            value={currentSort}
            onChange={(e) => updateQuery({ sort: e.target.value })}
            className="ds-well mt-1 min-h-[44px] w-full bg-[#f8f4e8] px-3 py-2 text-base text-[#182026] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6f4e] sm:text-sm"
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
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#475569]">
          <p className="font-ds-mono text-xs sm:text-sm">
            <span className="font-bold text-[#182026]">{totalCount}</span> active{" "}
            {totalCount === 1 ? "lot" : "lots"} available
            <span className="hidden sm:inline"> (expired lots auto-excluded)</span>
          </p>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push("/");
              }}
              className="ds-btn min-h-[40px] bg-[#fffdf7] px-3 text-sm font-bold text-[#2f6f4e] sm:min-h-[32px] sm:text-xs"
            >
              Reset all
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <div aria-label="Active filters" className="flex flex-wrap items-center gap-2">
            {currentQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  updateQuery({ q: "" });
                }}
                className="ds-btn inline-flex min-h-[36px] items-center gap-1.5 bg-[#e6f4ec] px-3 py-1 text-xs font-bold text-[#184e35]"
              >
                <span>Search: &ldquo;{currentQuery}&rdquo;</span>
                <span aria-hidden="true">×</span>
                <span className="sr-only">Remove search filter</span>
              </button>
            )}

            {currentCategory && (
              <button
                type="button"
                onClick={() => updateQuery({ category: "" })}
                className="ds-btn inline-flex min-h-[36px] items-center gap-1.5 bg-[#e6f4ec] px-3 py-1 text-xs font-bold text-[#184e35]"
              >
                <span>Category: {currentCategory}</span>
                <span aria-hidden="true">×</span>
                <span className="sr-only">Remove category filter</span>
              </button>
            )}

            {currentSourcing && (
              <button
                type="button"
                onClick={() => updateQuery({ sourcingType: "" })}
                className="ds-btn inline-flex min-h-[36px] items-center gap-1.5 bg-[#e6f4ec] px-3 py-1 text-xs font-bold text-[#184e35]"
              >
                <span>
                  Sourcing: {SOURCING_LABELS[currentSourcing] ?? currentSourcing}
                </span>
                <span aria-hidden="true">×</span>
                <span className="sr-only">Remove sourcing filter</span>
              </button>
            )}

            {currentVendor && (
              <button
                type="button"
                onClick={() => updateQuery({ vendorSlug: "" })}
                className="ds-btn inline-flex min-h-[36px] items-center gap-1.5 bg-[#e6f4ec] px-3 py-1 text-xs font-bold text-[#184e35]"
              >
                <span>
                  Vendor:{" "}
                  {vendors.find((v) => v.slug === currentVendor)?.region ??
                    currentVendor}
                </span>
                <span aria-hidden="true">×</span>
                <span className="sr-only">Remove vendor filter</span>
              </button>
            )}

            {currentSort && currentSort !== "newest" && (
              <button
                type="button"
                onClick={() => updateQuery({ sort: "" })}
                className="ds-btn inline-flex min-h-[36px] items-center gap-1.5 bg-[#efe9d8] px-3 py-1 text-xs font-bold text-[#182026]"
              >
                <span>Sort: {SORT_LABELS[currentSort] ?? currentSort}</span>
                <span aria-hidden="true">×</span>
                <span className="sr-only">Reset sort order</span>
              </button>
            )}
          </div>
        )}
      </div>

      {initialProducts.length === 0 ? (
        <div className="ds-frame border-dashed bg-[#fffdf7] p-8 text-center text-sm text-[#475569]">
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
                className="ds-frame flex flex-col justify-between bg-[#fffdf7] p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-[4px] border border-[#2f6f4e] bg-[#e6f4ec] px-2.5 py-0.5 font-ds-mono text-[11px] font-bold text-[#184e35]">
                      {SOURCING_LABELS[product.sourcingType] ??
                        product.sourcingType}
                    </span>
                    <span className="rounded-[4px] border border-[#2b3440] bg-[#ece4d0] px-2.5 py-0.5 font-ds-mono text-[11px] font-bold text-[#2b3440]">
                      {product.category}
                    </span>
                  </div>

                  <div className="my-3 flex items-center gap-3">
                    <div className="ds-well flex h-20 w-20 shrink-0 items-center justify-center bg-[#e8f0ec] p-1.5">
                      <img
                        src={product.pokemon.artworkUrl}
                        alt={product.pokemon.displayName}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-ds-mono text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                        #{String(product.pokemon.id).padStart(3, "0")} ·{" "}
                        {product.vendor.region}
                      </p>
                      <h2 className="text-base font-extrabold leading-snug text-[#182026]">
                        {product.name}
                      </h2>
                      <p className="text-xs text-[#475569]">
                        {product.vendor.name} · Source:{" "}
                        {product.pokemon.displayName}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-[#334155]">
                    {product.description}
                  </p>
                </div>

                <div className="mt-4 border-t-2 border-dashed border-[#cbd5e1] pt-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-ds-mono text-base font-bold text-[#182026]">
                      {formatCents(product.priceCents)}{" "}
                      <span className="text-xs font-normal text-[#64748b]">
                        {product.unitLabel}
                      </span>
                    </p>
                    <p className="font-ds-mono text-xs font-semibold text-[#475569]">
                      {product.totalAvailableStock} in stock
                    </p>
                  </div>

                  {primaryLot ? (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <span className="font-ds-mono text-[11px] text-[#64748b]">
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
                        className={`ds-btn min-h-[44px] w-full px-4 py-2 text-sm font-bold sm:min-h-[36px] sm:w-auto sm:px-3 sm:py-1.5 sm:text-xs ${
                          isAdded
                            ? "bg-[#b7791f] text-white"
                            : "bg-[#2f6f4e] text-white hover:bg-[#25593e]"
                        }`}
                      >
                        {isAdded ? "Added ✓" : "Add to Cart"}
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 font-ds-mono text-xs font-bold text-[#92400e]">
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