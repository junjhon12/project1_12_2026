"use client";

import { formatCents } from "@provisions/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/components/SessionProvider";
import { apiRequest } from "@/lib/api-client";
import type { CheckoutSessionResult } from "@/lib/types";

export default function CartPage() {
  const router = useRouter();
  const { user, token, cart, cartSubtotalCents, updateCartQty, clearCart } =
    useSession();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCheckout() {
    if (!token) {
      setError("Sign in with a Guest Demo account in the header to checkout.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<CheckoutSessionResult>(
        "/api/v1/orders/checkout",
        {
          method: "POST",
          token,
          body: {
            items: cart.map((item) => ({
              lotId: item.lotId,
              quantity: item.quantity,
            })),
          },
        }
      );

      clearCart();
      if (res.data.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
      } else {
        router.push(`/orders?orderId=${res.data.order.id}`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-stone-900">Your Provisions Cart</h1>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {cart.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
          Your cart is empty. Add perishable lots from the catalog to test atomic checkout.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <ul className="space-y-3 lg:col-span-2">
            {cart.map((item) => (
              <li
                key={item.lotId}
                className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={item.artworkUrl}
                    alt={item.productName}
                    className="h-14 w-14 rounded-lg bg-stone-100 object-contain p-1"
                  />
                  <div>
                    <h2 className="font-semibold text-stone-900">{item.productName}</h2>
                    <p className="text-xs text-stone-600">
                      {item.vendorName} · Lot {item.lotCode} · {formatCents(item.priceCents)} {item.unitLabel}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor={`qty-${item.lotId}`} className="sr-only">
                    Quantity for {item.productName}
                  </label>
                  <input
                    id={`qty-${item.lotId}`}
                    type="number"
                    min={0}
                    max={item.maxStock}
                    value={item.quantity}
                    onChange={(e) =>
                      updateCartQty(item.lotId, Number(e.target.value))
                    }
                    className="w-20 rounded border border-stone-300 px-2 py-1 text-sm"
                  />
                  <span className="w-20 text-right text-sm font-semibold">
                    {formatCents(item.priceCents * item.quantity)}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <aside className="h-fit rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="text-base font-bold text-stone-900">Order Summary</h2>
            <dl className="mt-4 flex justify-between border-t border-stone-100 pt-3 text-base font-bold">
              <dt>Subtotal</dt>
              <dd>{formatCents(cartSubtotalCents)}</dd>
            </dl>
            {!user && (
              <p className="mt-3 text-xs text-amber-800">
                Tip: click <strong>CUSTOMER</strong> in the header to sign in as a Guest Demo shopper.
              </p>
            )}
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCheckout()}
              className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              {submitting ? "Locking stock…" : "Proceed to Checkout"}
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}