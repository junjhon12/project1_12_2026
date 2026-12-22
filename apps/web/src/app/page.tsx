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
    const [prodRes, vendorRes] = await Promise.all([
      apiRequest<PublicProduct[]>(`/api/v1/products?${params.toString()}`),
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
    <div className="space-y-6">
      <section className="rounded-2xl bg-emerald-950 px-6 py-8 text-white">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
          Regional Provisions Collective
        </p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
          Traceable cuts, dairy &amp; coastal harvests
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-100">
          Every listing is tied to a verified Pokémon source cached from PokéAPI v2,
          tracked by perishable lot expiration, and protected by atomic stock locking.
        </p>
      </section>

      {fetchError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {fetchError}
        </div>
      ) : (
        <Suspense fallback={<p className="text-sm text-stone-500">Loading catalog…</p>}>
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