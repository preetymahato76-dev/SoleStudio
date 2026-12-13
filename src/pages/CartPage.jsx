import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { useAuth } from "@/context/AuthContext";
import { inr } from "@/lib/format";
import { fileUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function CartPage() {
  const { cart, updateQty, removeItem, applyCoupon, removeCoupon } = useStore();
  const { user } = useAuth();
  const [code, setCode] = useState("");
  const navigate = useNavigate();
  const items = cart.items || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="eyebrow">{user ? "" : "Guest cart — log in to sync"}</p>
      <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="cart-heading">Your Cart</h1>

      {items.length === 0 ? (
        <div className="mt-10 rounded-md border border-dashed py-24 text-center" data-testid="cart-empty">
          <ShoppingBag size={32} className="mx-auto text-muted-foreground" />
          <p className="mt-4 font-display text-xl">Your cart is empty</p>
          <p className="mt-2 text-sm text-muted-foreground">Find your perfect pair — or see it on your feet first with AI try-on.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button className="rounded-full bg-ink" onClick={() => navigate("/shop")}>Shop now</Button>
            <Button variant="outline" className="rounded-full border-2 border-ink" onClick={() => navigate("/virtual-try-on")}>Try shoes on</Button>
          </div>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <div className="divide-y" data-testid="cart-items">
            {items.map((it, i) => (
              <div key={`${it.product_id}-${it.size}-${it.color}`} className="flex gap-4 py-5" data-testid={`cart-item-${i}`}>
                <img src={fileUrl(it.image)} alt={it.name} className="h-28 w-24 cursor-pointer rounded-sm object-cover" onClick={() => navigate(`/product/${it.product_id}`)} />
                <div className="flex flex-1 flex-col">
                  <div className="flex justify-between">
                    <div>
                      <p className="eyebrow">{it.brand}</p>
                      <button className="font-medium hover:text-electric" onClick={() => navigate(`/product/${it.product_id}`)} data-testid={`cart-name-${i}`}>{it.name}</button>
                      <p className="mt-1 text-sm text-muted-foreground">Size {it.size} · {it.color}</p>
                    </div>
                    <p className="font-medium" data-testid={`cart-line-total-${i}`}>{inr(it.line_total)}</p>
                  </div>
                  <div className="mt-auto flex items-center gap-3 pt-3">
                    <div className="flex items-center border">
                      <Button variant="ghost" size="icon" className="h-8 w-8" data-testid={`cart-qty-minus-${i}`} onClick={() => updateQty(it, it.qty - 1)}><Minus size={12} /></Button>
                      <span className="w-8 text-center font-mono text-sm" data-testid={`cart-qty-${i}`}>{it.qty}</span>
                      <Button variant="ghost" size="icon" className="h-8 w-8" data-testid={`cart-qty-plus-${i}`} onClick={() => updateQty(it, Math.min(10, it.qty + 1))}><Plus size={12} /></Button>
                    </div>
                    <Button variant="ghost" size="sm" className="text-destructive" data-testid={`cart-remove-${i}`} onClick={() => removeItem(it)}>
                      <Trash2 size={13} className="mr-1" /> Remove
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="h-fit rounded-md border bg-card p-6" data-testid="cart-summary">
            <h2 className="font-display text-xl font-bold">Summary</h2>

            {cart.coupon_code ? (
              <div className="mt-4 flex items-center justify-between rounded-sm bg-electric/10 px-3 py-2 text-sm" data-testid="cart-coupon-applied">
                <span className="flex items-center gap-2 font-mono text-electric"><Tag size={13} /> {cart.coupon_code}</span>
                <button className="text-xs text-muted-foreground underline" onClick={removeCoupon} data-testid="cart-coupon-remove">remove</button>
              </div>
            ) : (
              <form className="mt-4 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await applyCoupon(code)) setCode(""); }} data-testid="cart-coupon-form">
                <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Coupon code (try SOLE10)" data-testid="cart-coupon-input" />
                <Button type="submit" variant="outline" data-testid="cart-coupon-apply">Apply</Button>
              </form>
            )}

            <dl className="mt-5 space-y-2.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd data-testid="cart-subtotal">{inr(cart.subtotal)}</dd></div>
              {cart.discount > 0 && <div className="flex justify-between text-green-600"><dt>Discount</dt><dd data-testid="cart-discount">−{inr(cart.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd data-testid="cart-delivery">{cart.delivery === 0 ? "Free" : inr(cart.delivery)}</dd></div>
              <div className="flex justify-between border-t pt-3 font-display text-lg font-bold"><dt>Total</dt><dd data-testid="cart-total">{inr(cart.total)}</dd></div>
            </dl>
            {cart.delivery > 0 && <p className="mt-2 text-xs text-muted-foreground">Free delivery on orders over ₹2,999.</p>}

            <Button size="lg" className="mt-6 w-full rounded-full bg-ink" data-testid="cart-checkout" onClick={() => navigate("/checkout")}>
              Proceed to checkout
            </Button>
            {!user && <p className="mt-3 text-center text-xs text-muted-foreground">You'll need to log in at checkout — your cart comes with you.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
