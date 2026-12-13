import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import API, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const StoreContext = createContext(null);

export const FREE_DELIVERY_OVER = 2999;
export const DELIVERY_FEE = 99;
const COUPONS = { SOLE10: 10, TRYON15: 15 };
const GUEST_KEY = "solestudio_guest_cart";

const guestCart = () => {
  try {
    return JSON.parse(localStorage.getItem(GUEST_KEY)) || { items: [], coupon: null };
  } catch {
    return { items: [], coupon: null };
  }
};

const saveGuestCart = (c) => localStorage.setItem(GUEST_KEY, JSON.stringify(c));

export function guestTotals(cart) {
  const subtotal = cart.items.reduce((s, i) => s + i.price * i.qty, 0);
  const pct = cart.coupon && COUPONS[cart.coupon] ? COUPONS[cart.coupon] : 0;
  const discount = Math.round(subtotal * pct * 100) / 100;
  const delivery = subtotal >= FREE_DELIVERY_OVER ? 0 : DELIVERY_FEE;
  return { items: cart.items, subtotal, discount, coupon_code: cart.coupon, delivery, total: Math.max(subtotal - discount, 0) + delivery };
}

export function StoreProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], subtotal: 0, discount: 0, coupon_code: null, delivery: 0, total: 0 });
  const [wishlist, setWishlist] = useState({ product_ids: [], items: [] });

  useEffect(() => {
    if (user === null) return; // still checking
    if (user) {
      const guest = guestCart();
      API.post("/cart/merge", { items: guest.items.map(({ product_id, size, color, qty }) => ({ product_id, size, color, qty })) })
        .then(({ data }) => setCart(data))
        .catch(() => API.get("/cart").then(({ data }) => setCart(data)).catch(() => {}));
      saveGuestCart({ items: [], coupon: null });
      API.get("/wishlist").then(({ data }) => setWishlist(data)).catch(() => {});
    } else {
      const g = guestCart();
      setCart(guestTotals(g));
      setWishlist({ product_ids: [], items: [] });
    }
  }, [user]);

  const mutate = useCallback(
    async (fn) => {
      if (user) {
        try {
          const { data } = await fn();
          setCart(data);
        } catch (e) {
          toast.error(apiError(e));
        }
      } else {
        const g = guestCart();
        const next = fn(g);
        saveGuestCart(next);
        setCart(guestTotals(next));
      }
    },
    [user]
  );

  const addToCart = useCallback(
    (product, size, color, qty = 1) =>
      mutate((g) => {
        const items = user ? null : [...g.items];
        if (!user) {
          const found = items.find((i) => i.product_id === product.id && i.size === size && i.color === color);
          if (found) found.qty = Math.min(found.qty + qty, 10);
          else items.push({ product_id: product.id, size, color, qty });
          return { ...g, items };
        }
        return API.post("/cart/items", { product_id: product.id, size, color, qty });
      }),
    [mutate, user]
  );

  const updateQty = useCallback(
    (item, qty) =>
      mutate((g) => {
        if (!user) {
          const items = qty > 0 ? g.items.map((i) => (i === item ? { ...i, qty } : i)) : g.items.filter((i) => i !== item);
          return { ...g, items };
        }
        return API.patch("/cart/items", { product_id: item.product_id, size: item.size, color: item.color, qty });
      }),
    [mutate, user]
  );

  const removeItem = useCallback(
    (item) =>
      mutate((g) => {
        if (!user) {
          return { ...g, items: g.items.filter((i) => !(i.product_id === item.product_id && i.size === item.size && i.color === item.color)) };
        }
        return API.delete(`/cart/items/${item.product_id}`, { params: { size: item.size, color: item.color } });
      }),
    [mutate, user]
  );

  const applyCoupon = useCallback(
    async (code) => {
      if (user) {
        try {
          const { data } = await API.post("/cart/coupon", { code });
          setCart(data);
          return true;
        } catch (e) {
          toast.error(apiError(e, "Invalid coupon code"));
          return false;
        }
      }
      const codeU = code.trim().toUpperCase();
      if (!COUPONS[codeU]) {
        toast.error("Invalid coupon code");
        return false;
      }
      const g = guestCart();
      g.coupon = codeU;
      saveGuestCart(g);
      setCart(guestTotals(g));
      return true;
    },
    [user]
  );

  const removeCoupon = useCallback(
    () =>
      mutate((g) => {
        if (!user) return { ...g, coupon: null };
        return API.delete("/cart/coupon");
      }),
    [mutate, user]
  );

  const refreshCart = useCallback(() => {
    if (user) API.get("/cart").then(({ data }) => setCart(data)).catch(() => {});
    else setCart(guestTotals(guestCart()));
  }, [user]);

  const toggleWishlist = useCallback(
    async (product) => {
      if (!user) {
        toast.error("Please log in to save favourites");
        return null;
      }
      try {
        const { data } = await API.post(`/wishlist/${product.id}`);
        const { data: wl } = await API.get("/wishlist");
        setWishlist(wl);
        toast.success(data.in_wishlist ? "Added to wishlist" : "Removed from wishlist");
        return data.in_wishlist;
      } catch (e) {
        toast.error(apiError(e));
        return null;
      }
    },
    [user]
  );

  const inWishlist = useCallback((id) => wishlist.product_ids?.includes(id), [wishlist]);

  return (
    <StoreContext.Provider
      value={{ cart, wishlist, addToCart, updateQty, removeItem, applyCoupon, removeCoupon, refreshCart, toggleWishlist, inWishlist, setCart }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export const useStore = () => useContext(StoreContext);
