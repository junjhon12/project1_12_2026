import { Suspense } from "react";
import { CatalogClient } from "@/components/CatalogClient";
import { apiRequest } from "@/lib/api-client";
import type { PublicProduct, PublicVendor } from "@/lib/types";

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const resolved = await searchParams;
  const params = new URLSearchParams();

  for (const key of ["q", "category", "sourcingType", "vendorSlug", "sort"]) {
    const val = resolved[key];
    if (typeof val === "string" && val.length > 0) {
      params.set(key, val);
    }
  }

  let products: PublicProduct[] = [];
  let totalCount = 0;
  let vendors: PublicVendor[] = [];
  let fetchError: string | null = null;

  try {
    const qs = params.toString();
    const [prodRes, vendorRes] = await Promise.all([
      apiRequest<PublicProduct[]>(qs ? `/api/v1/products?${qs}` : "/api/v1/products"),
      apiRequest<PublicVendor[]>("/api/v1/vendors"),
    ]);
    products = prodRes.data;
    totalCount = prodRes.meta?.total ?? prodRes.data.length;
    vendors = vendorRes.data;
  } catch (err: unknown) {
    fetchError =
      err instanceof Error
        ? err.message
        : "Unable to load catalog right now.";
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="rounded-2xl border border-stone-200 bg-white px-5 py-5 shadow-sm sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-950 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-widest text-emerald-100">
            Regional Provisions Collective
          </span>
          <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-600">
            Live PokéAPI v2 cache · Perishable lot tracking
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          Traceable cuts, dairy &amp; coastal harvests
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base">
          Independent regional storefronts with verified source Pokémon, integer-cent
          pricing, and automatic expired-lot exclusion.
        </p>
      </header>

      {fetchError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {fetchError}
        </div>
      ) : (
        <Suspense
          fallback={
            <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
              Loading catalog…
            </div>
          }
        >
          <CatalogClient
            initialProducts={products}
            vendors={vendors}
            totalCount={totalCount}
          />
        </Suspense>
      )}
    </div>
  );
}