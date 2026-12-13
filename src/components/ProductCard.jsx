import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, Wand2, Star } from "lucide-react";
import { fileUrl } from "@/lib/api";
import { inr, discountPct } from "@/lib/format";
import { useStore } from "@/context/StoreContext";

const Stars = ({ rating, size = 12 }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Star key={i} size={size} className={i <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-stone-300"} />
    ))}
  </span>
);

export { Stars };

export default function ProductCard({ product, index = 0 }) {
  const navigate = useNavigate();
  const { toggleWishlist, inWishlist } = useStore();
  const [hover, setHover] = useState(false);
  const off = discountPct(product.price, product.compare_at);
  const wished = inWishlist(product.id);

  return (
    <div
      className="group relative fade-up cursor-pointer"
      style={{ animationDelay: `${(index % 8) * 60}ms` }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => navigate(`/product/${product.id}`)}
      data-testid={`product-card-${product.name.toLowerCase().replace(/\s+/g, "-")}`}
    >
      <div className="img-zoom-wrap relative aspect-[4/5] rounded-md bg-secondary">
        <img
          src={fileUrl(hover && product.images[1] ? product.images[1] : product.images[0])}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          {off > 0 && <span className="rounded-sm bg-ink px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-white">-{off}%</span>}
          {product.is_new && <span className="rounded-sm bg-electric px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white">New</span>}
          {product.stock === 0 && <span className="rounded-sm bg-stone-700 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white">Sold out</span>}
        </div>
        <button
          data-testid={`wishlist-btn-${product.id}`}
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product);
          }}
          className="absolute right-2 top-2 rounded-full bg-white/90 p-2 opacity-0 shadow transition-all duration-300 hover:scale-110 group-hover:opacity-100"
          aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart size={14} className={wished ? "fill-red-500 text-red-500" : "text-ink"} />
        </button>
        <button
          data-testid={`tryon-quick-${product.id}`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/virtual-try-on?product=${product.id}`);
          }}
          className="absolute bottom-2 left-2 right-2 flex items-center justify-center gap-2 rounded-sm bg-ink py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-white opacity-0 transition-all duration-300 hover:bg-electric group-hover:opacity-100"
        >
          <Wand2 size={13} /> Try it on
        </button>
      </div>
      <div className="pt-3">
        <div className="flex items-center justify-between">
          <p className="eyebrow">{product.brand}</p>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Stars rating={product.rating} /> {product.rating.toFixed(1)}
          </span>
        </div>
        <h3 className="mt-0.5 text-[15px] font-medium leading-snug">{product.name}</h3>
        <p className="mt-1 text-sm">
          <span className="font-medium">{inr(product.price)}</span>
          {off > 0 && <span className="ml-2 text-xs text-muted-foreground line-through">{inr(product.compare_at)}</span>}
        </p>
      </div>
    </div>
  );
}
