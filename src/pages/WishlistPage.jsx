import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Heart, ShoppingBag, Trash2, Wand2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { inr, discountPct } from "@/lib/format";
import { fileUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";

export default function WishlistPage() {
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const navigate = useNavigate();
  const items = wishlist.items || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="eyebrow">Saved for later</p>
      <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="wishlist-heading">Wishlist</h1>

      {!items.length ? (
        <div className="mt-10 rounded-md border border-dashed py-24 text-center" data-testid="wishlist-empty">
          <Heart size={32} className="mx-auto text-muted-foreground" />
          <p className="mt-4 font-display text-xl">Nothing saved yet</p>
          <p className="mt-2 text-sm text-muted-foreground">Tap the heart on any style to keep it here — synced to your account when you log in.</p>
          <Button className="mt-6 rounded-full bg-ink" onClick={() => navigate("/shop")}>Browse the collection</Button>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="wishlist-grid">
          {items.map((p) => {
            const off = discountPct(p.price, p.compare_at);
            return (
              <div key={p.id} className="fade-up flex gap-4 rounded-md border bg-card p-4" data-testid={`wishlist-item-${p.id}`}>
                <img src={fileUrl(p.images[0])} alt={p.name} className="h-28 w-24 cursor-pointer rounded-sm object-cover" onClick={() => navigate(`/product/${p.id}`)} />
                <div className="flex flex-1 flex-col">
                  <p className="eyebrow">{p.brand}</p>
                  <button className="text-left font-medium hover:text-electric" onClick={() => navigate(`/product/${p.id}`)} data-testid={`wishlist-name-${p.id}`}>{p.name}</button>
                  <p className="mt-1 text-sm">
                    <span className="font-medium">{inr(p.price)}</span>
                    {off > 0 && <span className="ml-2 text-xs text-muted-foreground line-through">{inr(p.compare_at)}</span>}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                    <Button size="sm" className="h-8 rounded-full bg-ink text-xs" data-testid={`wishlist-add-cart-${p.id}`}
                      disabled={p.stock === 0}
                      onClick={async () => { await addToCart(p, p.sizes[Math.floor(p.sizes.length / 2)], p.colors?.[0]?.name || ""); toast.success(`${p.name} added to cart`); }}>
                      <ShoppingBag size={12} className="mr-1" /> {p.stock === 0 ? "Sold out" : "Add to cart"}
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 rounded-full text-xs" data-testid={`wishlist-tryon-${p.id}`} onClick={() => navigate(`/virtual-try-on?product=${p.id}`)}>
                      <Wand2 size={12} className="mr-1" /> Try on
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 rounded-full text-xs text-destructive" data-testid={`wishlist-remove-${p.id}`} onClick={() => toggleWishlist(p)}>
                      <Trash2 size={12} className="mr-1" /> Remove
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
