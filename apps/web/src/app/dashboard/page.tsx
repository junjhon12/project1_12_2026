"use client";

import {
  formatCents,
  ProductCategorySchema,
  SourcingTypeSchema,
} from "@provisions/shared";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSession } from "@/components/SessionProvider";
import { apiRequest } from "@/lib/api-client";
import type {
  VendorLotWithProduct,
  VendorOrderItem,
  VendorProduct,
  VendorSummary,
} from "@/lib/types";

export default function DashboardPage() {
  const { user, token, isLoadingAuth } = useSession();

  const [summary, setSummary] = useState<VendorSummary | null>(null);
  const [products, setProducts] = useState<VendorProduct[]>([]);
  const [lots, setLots] = useState<VendorLotWithProduct[]>([]);
  const [orderItems, setOrderItems] = useState<VendorOrderItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // ADMIN create product form state
  const [pokemonId, setPokemonId] = useState("25");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("MEAT");
  const [sourcingType, setSourcingType] = useState<string>("REGENERATIVE");
  const [priceCents, setPriceCents] = useState("1500");
  const [unitLabel, setUnitLabel] = useState("per 250g pack");

  const loadDashboard = useCallback(async (authToken: string) => {
    setError(null);
    const [sumRes, prodRes, lotRes, itemRes] = await Promise.all([
      apiRequest<VendorSummary>("/api/v1/vendors/me", { token: authToken }),
      apiRequest<VendorProduct[]>("/api/v1/vendors/me/products", {
        token: authToken,
      }),
      apiRequest<VendorLotWithProduct[]>("/api/v1/vendors/me/lots", {
        token: authToken,
      }),
      apiRequest<VendorOrderItem[]>("/api/v1/orders/vendor/me/items", {
        token: authToken,
      }),
    ]);
    setSummary(sumRes.data);
    setProducts(prodRes.data);
    setLots(lotRes.data);
    setOrderItems(itemRes.data);
  }, []);

  useEffect(() => {
    if (isLoadingAuth) return;
    if (!token || (user?.role !== "ADMIN" && user?.role !== "MEMBER")) {
      return;
    }
    void loadDashboard(token).catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Failed to load dashboard")
    );
  }, [token, user?.role, isLoadingAuth, loadDashboard]);

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest<VendorProduct>("/api/v1/vendors/me/products", {
        method: "POST",
        token,
        body: {
          pokemonId: Number(pokemonId),
          name,
          description,
          category,
          sourcingType,
          priceCents: Number(priceCents),
          unitLabel,
        },
      });
      setName("");
      setDescription("");
      setStatusMsg("Product created and PokéAPI metadata cached.");
      await loadDashboard(token);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create product");
    }
  }

  if (!isLoadingAuth && (!user || (user.role !== "ADMIN" && user.role !== "MEMBER"))) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        Vendor Dashboard requires a <strong>MEMBER</strong> or <strong>ADMIN</strong> Guest Demo session.
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            {summary?.vendor.name ?? "Vendor Dashboard"}
          </h1>
          <p className="text-sm text-stone-600">
            Role: <strong>{user?.role}</strong> · Tenant-scoped inventory &amp; fulfillment
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}
      {statusMsg && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {statusMsg}
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-xs text-stone-500">Active Lots</p>
            <p className="mt-1 text-2xl font-bold">{summary.stats.activeLots}</p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-xs text-stone-500">Expiring ≤ 3d</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">
              {summary.stats.expiringWithin3DaysLots}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-xs text-stone-500">Expired Lots</p>
            <p className="mt-1 text-2xl font-bold text-red-700">
              {summary.stats.expiredLots}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-xs text-stone-500">Pending Items</p>
            <p className="mt-1 text-2xl font-bold">{summary.stats.pendingOrderItems}</p>
          </div>
        </div>
      )}

      {user?.role === "ADMIN" && (
        <form
          onSubmit={handleCreateProduct}
          className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <h2 className="col-span-full text-base font-bold text-stone-900">
            List New Product (Caches PokéAPI v2)
          </h2>
          <input
            type="number"
            min={1}
            max={1025}
            value={pokemonId}
            onChange={(e) => setPokemonId(e.target.value)}
            placeholder="Pokémon ID (e.g. 25)"
            aria-label="Pokémon ID"
            required
            className="rounded border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Product name"
            aria-label="Product name"
            required
            className="rounded border border-stone-300 px-3 py-2 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Category"
            className="rounded border border-stone-300 px-3 py-2 text-sm"
          >
            {ProductCategorySchema.options.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={sourcingType}
            onChange={(e) => setSourcingType(e.target.value)}
            aria-label="Sourcing type"
            className="rounded border border-stone-300 px-3 py-2 text-sm"
          >
            {SourcingTypeSchema.options.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <input
            type="number"
            min={50}
            value={priceCents}
            onChange={(e) => setPriceCents(e.target.value)}
            placeholder="Price in cents"
            aria-label="Price in cents"
            required
            className="rounded border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={unitLabel}
            onChange={(e) => setUnitLabel(e.target.value)}
            placeholder="Unit label"
            aria-label="Unit label"
            required
            className="rounded border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (min 10 chars)"
            aria-label="Description"
            required
            minLength={10}
            className="rounded border border-stone-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
          >
            Create Product
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="text-base font-bold text-stone-900">
            Perishable Lots ({lots.length})
          </h2>
          <ul className="mt-3 divide-y divide-stone-100 text-sm">
            {lots.map((lot) => (
              <li key={lot.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-semibold">{lot.lotCode}</span> ·{" "}
                  {lot.product.name}
                </div>
                <span
                  className={
                    lot.isExpired
                      ? "font-semibold text-red-700"
                      : "text-stone-700"
                  }
                >
                  {lot.isExpired ? "EXPIRED" : `${lot.stock} left`}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="text-base font-bold text-stone-900">
            Fulfillment Queue ({orderItems.length})
          </h2>
          <ul className="mt-3 divide-y divide-stone-100 text-sm">
            {orderItems.map((item) => (
              <li key={item.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-semibold">{item.productName}</span> ×{" "}
                  {item.quantity} ({item.customerName})
                </div>
                <span className="font-medium">
                  {formatCents(item.lineTotalCents)} · {item.fulfillmentStatus}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-base font-bold text-stone-900">
          Products ({products.length})
        </h2>
        <ul className="mt-3 divide-y divide-stone-100 text-sm">
          {products.map((prod) => (
            <li key={prod.id} className="flex items-center justify-between py-2">
              <span>
                <strong>{prod.name}</strong> ({prod.pokemon.displayName})
              </span>
              <span>
                {formatCents(prod.priceCents)} {prod.unitLabel} ·{" "}
                {prod.isActive ? "Active" : "Archived"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}