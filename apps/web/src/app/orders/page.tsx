"use client";

import { formatCents } from "@provisions/shared";
import { useEffect, useState } from "react";
import { useSession } from "@/components/SessionProvider";
import { apiRequest } from "@/lib/api-client";
import type { OrderRecord } from "@/lib/types";

export default function OrdersPage() {
  const { token, isLoadingAuth } = useSession();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoadingAuth) return;
    if (!token) {
      setOrders([]);
      return;
    }

    setLoading(true);
    setError(null);
    void apiRequest<OrderRecord[]>("/api/v1/orders/mine", { token })
      .then((res) => setOrders(res.data))
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Failed to load orders")
      )
      .finally(() => setLoading(false));
  }, [token, isLoadingAuth]);

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-stone-900">Your Orders</h1>

      {!token && !isLoadingAuth && (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
          Sign in using a Guest Demo button in the header to inspect orders.
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-stone-500">Loading orders…</p>
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => (
            <li
              key={order.id}
              className="rounded-xl border border-stone-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                <div>
                  <span className="text-sm font-bold text-stone-900">
                    Order #{order.id.slice(-8)}
                  </span>
                  <span className="ml-3 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-800">
                    {order.status}
                  </span>
                </div>
                <p className="text-sm font-bold text-stone-900">
                  {formatCents(order.totalCents)}
                </p>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm text-stone-700">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between">
                    <span>
                      {item.productName} ({item.vendorName}, Lot {item.lotCode}) ×{" "}
                      {item.quantity}
                    </span>
                    <span className="font-medium">
                      {formatCents(item.lineTotalCents)} · {item.fulfillmentStatus}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}