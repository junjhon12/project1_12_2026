"use client";

import type { Role } from "@provisions/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiRequest } from "@/lib/api-client";
import type { AuthResponseData, AuthUser, CartItem } from "@/lib/types";

const TOKEN_STORAGE_KEY = "provisions_token";
const CART_STORAGE_KEY = "provisions_cart";

interface SessionContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoadingAuth: boolean;
  cart: CartItem[];
  cartCount: number;
  cartSubtotalCents: number;
  loginDemo: (role: Role) => Promise<void>;
  logout: () => Promise<void>;
  addToCart: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  updateCartQty: (lotId: string, quantity: number) => void;
  clearCart: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    const savedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    const savedCart = window.localStorage.getItem(CART_STORAGE_KEY);

    if (savedCart) {
      try {
        const parsed = JSON.parse(savedCart) as CartItem[];
        if (Array.isArray(parsed)) {
          setCart(parsed);
        }
      } catch {
        window.localStorage.removeItem(CART_STORAGE_KEY);
      }
    }

    if (!savedToken) {
      setIsLoadingAuth(false);
      return;
    }

    setToken(savedToken);
    void apiRequest<{ user: AuthUser }>("/api/v1/auth/me", {
      token: savedToken,
    })
      .then((res) => {
        setUser(res.data.user);
      })
      .catch(() => {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        setIsLoadingAuth(false);
      });
  }, []);

  const persistCart = useCallback((nextCart: CartItem[]) => {
    setCart(nextCart);
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextCart));
  }, []);

  const loginDemo = useCallback(async (role: Role) => {
    const res = await apiRequest<AuthResponseData>("/api/v1/auth/demo", {
      method: "POST",
      body: { role },
    });
    window.localStorage.setItem(TOKEN_STORAGE_KEY, res.data.accessToken);
    setToken(res.data.accessToken);
    setUser(res.data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest<{ loggedOut: boolean }>("/api/v1/auth/logout", {
        method: "POST",
        token,
      });
    } finally {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken(null);
      setUser(null);
    }
  }, [token]);

  const addToCart = useCallback(
    (item: Omit<CartItem, "quantity">, qty = 1) => {
      setCart((prev) => {
        const existing = prev.find((c) => c.lotId === item.lotId);
        const next = existing
          ? prev.map((c) =>
              c.lotId === item.lotId
                ? { ...c, quantity: Math.min(c.maxStock, c.quantity + qty) }
                : c
            )
          : [...prev, { ...item, quantity: Math.min(item.maxStock, qty) }];
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    },
    []
  );

  const updateCartQty = useCallback(
    (lotId: string, quantity: number) => {
      const next =
        quantity <= 0
          ? cart.filter((c) => c.lotId !== lotId)
          : cart.map((c) =>
              c.lotId === lotId
                ? { ...c, quantity: Math.min(c.maxStock, quantity) }
                : c
            );
      persistCart(next);
    },
    [cart, persistCart]
  );

  const clearCart = useCallback(() => {
    persistCart([]);
  }, [persistCart]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotalCents = useMemo(
    () => cart.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
    [cart]
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      token,
      isLoadingAuth,
      cart,
      cartCount,
      cartSubtotalCents,
      loginDemo,
      logout,
      addToCart,
      updateCartQty,
      clearCart,
    }),
    [
      user,
      token,
      isLoadingAuth,
      cart,
      cartCount,
      cartSubtotalCents,
      loginDemo,
      logout,
      addToCart,
      updateCartQty,
      clearCart,
    ]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used inside SessionProvider");
  }
  return ctx;
}