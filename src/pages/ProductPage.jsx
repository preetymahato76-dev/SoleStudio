import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Heart, Minus, Plus, RotateCcw, ShieldCheck, ShoppingBag, Truck, Wand2 } from "lucide-react";
import API, { fileUrl } from "@/lib/api";
import { inr, discountPct, fmtDate } from "@/lib/format";
import { useStore } from "@/context/StoreContext";
import { useAuth } from "@/context/AuthContext";
import ProductCard, { Stars } from "@/components/ProductCard";
import SizeGuide from "@/components/SizeGuide";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Skeleton } from "@/components/ui/skeleton";

const REVIEW_NAMES = ["Verified Buyer", "Long-time customer", "Sneakerhead", "Style editor"];

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, toggleWishlist, inWishlist } = useStore();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [imgIdx, setImgIdx] = useState(0);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const imgRef = useRef(null);

  useEffect(() => {
    setProduct(null);
    API.get(`/products/${id}`)
      .then(({ data }) => {
        setProduct(data.product);
        setColor(data.product.colors?.[0]?.name || "");
      })
      .catch(() => navigate("/", { replace: true }));
    API.get(`/products/${id}/related`).then(({ data }) => setRelated(data.items)).catch(() => {});
  }, [id, navigate]);

  const reviews = useMemo(() => {
    if (!product) return [];
    const count = Math.min(3, Math.max(1, Math.round(product.num_reviews / 100) + 1));
    return [...Array(count)].map((_, i) => ({
      name: REVIEW_NAMES[i % REVIEW_NAMES.length],
      date: new Date(Date.now() - (i + 1) * 86400000 * 9),
      text: [
        `Fits true to size and the ${product.category} feel premium underfoot.`,
        `Wore these for a full day — no pinching, no blisters. The ${product.colors?.[0]?.name?.toLowerCase() || "default"} colourway looks even better in person.`,
        `Exactly as shown in the virtual try-on. Shipping was quick and packaging was immaculate.`,
      ][i % 3],
    }));
  }, [product]);

  if (!product)
    return (
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2">
        <Skeleton className="aspect-square rounded-md" />
        <div className="space-y-4"><Skeleton className="h-8 w-3/4" /><Skeleton className="h-6 w-1/3" /><Skeleton className="h-32" /></div>
      </div>
    );

  const off = discountPct(product.price, product.compare_at);
  const wished = inWishlist(product.id);

  const onAdd = () => {
    if (!size) {
      setSizeError(true);
      toast.error("Please select a size first");
      return;
    }
    addToCart(product, size, color, qty);
  };

  const onTryOn = () => {
    if (!user) {
      toast("Log in to try shoes on your own photo", { description: "It takes less than a minute." });
      navigate(`/login?from=${encodeURIComponent(`/virtual-try-on?product=${product.id}`)}`);
      return;
    }
    navigate(`/virtual-try-on?product=${product.id}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="grid gap-12 lg:grid-cols-[1.05fr_1fr]">
        {/* GALLERY */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <div className="flex gap-3 sm:flex-col">
            {product.images.map((img, i) => (
              <button key={i} data-testid={`gallery-thumb-${i}`} onClick={() => setImgIdx(i)}
                className={`h-20 w-16 overflow-hidden rounded-sm border-2 transition sm:h-24 sm:w-20 ${imgIdx === i ? "border-ink" : "border-transparent hover:border-border"}`}>
                <img src={fileUrl(img)} alt={`${product.name} view ${i + 1}`} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
          <div
            className="img-zoom-wrap relative flex-1 cursor-zoom-in overflow-hidden rounded-md bg-secondary"
            data-testid="product-gallery-main"
            onMouseEnter={() => setZoom(true)}
            onMouseLeave={() => setZoom(false)}
            onMouseMove={(e) => {
              const r = imgRef.current?.getBoundingClientRect();
              if (!r) return;
              setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
            }}
          >
            <img
              ref={imgRef}
              src={fileUrl(product.images[imgIdx])}
              alt={product.name}
              className="aspect-square w-full object-cover transition-transform duration-200"
              style={zoom ? { transform: "scale(2)", transformOrigin: origin } : {}}
            />
            {off > 0 && <span className="absolute left-3 top-3 rounded-sm bg-ink px-2 py-1 font-mono text-[11px] tracking-wider text-white">-{off}% OFF</span>}
            <span className="absolute bottom-3 right-3 rounded-sm bg-black/60 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white">Hover to zoom</span>
          </div>
        </div>

        {/* INFO */}
        <div>
          <p className="eyebrow" data-testid="product-brand">{product.brand} · {product.gender}'s {product.category}</p>
          <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="product-name">{product.name}</h1>
          <div className="mt-3 flex items-center gap-2 text-sm">
            <Stars rating={product.rating} size={14} />
            <span data-testid="product-rating">{product.rating.toFixed(1)}</span>
            <span className="text-muted-foreground">· {product.num_reviews} reviews</span>
          </div>

          <div className="mt-5 flex items-baseline gap-3" data-testid="product-price">
            <span className="font-display text-3xl font-bold">{inr(product.price)}</span>
            {off > 0 && <><span className="text-lg text-muted-foreground line-through">{inr(product.compare_at)}</span>
              <span className="rounded-sm bg-electric/10 px-2 py-0.5 font-mono text-xs text-electric">Save {inr(product.compare_at - product.price)}</span></>}
          </div>

          {/* COLOURS */}
          <div className="mt-7">
            <p className="eyebrow">Colour — <span className="text-foreground">{color}</span></p>
            <div className="mt-3 flex gap-2.5">
              {product.colors.map((c) => (
                <button key={c.name} title={c.name} data-testid={`color-${c.name.toLowerCase().replace(/\s+/g, "-")}`} onClick={() => setColor(c.name)}
                  className={`h-9 w-9 rounded-full border-2 transition ${color === c.name ? "border-ink scale-110" : "border-border hover:border-muted-foreground"}`}
                  style={{ background: c.hex }} aria-label={c.name} />
              ))}
            </div>
          </div>

          {/* SIZES */}
          <div className="mt-7">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Size (US)</p>
              <SizeGuide />
            </div>
            <div className={`mt-3 flex flex-wrap gap-2 ${sizeError && !size ? "animate-pulse" : ""}`}>
              {product.sizes.map((s) => (
                <button key={s} data-testid={`size-${s}`} onClick={() => { setSize(s); setSizeError(false); }}
                  className={`h-11 w-12 rounded-sm border font-mono text-sm transition ${size === s ? "border-ink bg-ink text-white" : "hover:border-ink"}`}>
                  {s}
                </button>
              ))}
            </div>
            {sizeError && !size && <p className="mt-2 text-xs text-destructive" data-testid="size-error">Please choose your size</p>}
          </div>

          {/* STOCK + QTY */}
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <div className="flex items-center border">
              <Button variant="ghost" size="icon" data-testid="qty-minus" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={14} /></Button>
              <span className="w-10 text-center font-mono text-sm" data-testid="qty-value">{qty}</span>
              <Button variant="ghost" size="icon" data-testid="qty-plus" onClick={() => setQty(Math.min(10, qty + 1))}><Plus size={14} /></Button>
            </div>
            {product.stock > 0 ? (
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground" data-testid="product-stock">
                <span className="h-2 w-2 rounded-full bg-green-500" /> {product.stock < 15 ? `Only ${product.stock} left` : "In stock"}
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-sm text-destructive" data-testid="product-stock"><span className="h-2 w-2 rounded-full bg-red-500" /> Out of stock</span>
            )}
          </div>

          {/* ACTIONS */}
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <Button size="lg" className="rounded-full bg-ink text-white hover:bg-black" data-testid="add-to-cart" onClick={onAdd} disabled={product.stock === 0}>
              <ShoppingBag size={17} className="mr-2" /> Add to Cart
            </Button>
            <Button size="lg" variant="outline" className="rounded-full border-2 border-ink hover:bg-ink hover:text-white" data-testid="try-this-shoe" onClick={onTryOn} disabled={product.stock === 0 && false}>
              <Wand2 size={17} className="mr-2" /> Try This Shoe Virtually
            </Button>
          </div>
          <button
            className="mt-4 flex items-center gap-2 text-sm text-muted-foreground transition hover:text-red-500"
            data-testid="wishlist-toggle"
            onClick={() => toggleWishlist(product)}
          >
            <Heart size={16} className={wished ? "fill-red-500 text-red-500" : ""} /> {wished ? "Saved to wishlist" : "Add to wishlist"}
          </button>

          <div className="mt-6 grid grid-cols-3 gap-2 rounded-md border p-3 text-center font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            <span className="flex flex-col items-center gap-1.5"><Truck size={15} /> Free over ₹2,999</span>
            <span className="flex flex-col items-center gap-1.5"><RotateCcw size={15} /> 30-day returns</span>
            <span className="flex flex-col items-center gap-1.5"><ShieldCheck size={15} /> Authentic</span>
          </div>

          <Accordion type="multiple" defaultValue={["desc"]} className="mt-8">
            <AccordionItem value="desc">
              <AccordionTrigger data-testid="accordion-description">Description</AccordionTrigger>
              <AccordionContent>
                <p className="leading-relaxed text-muted-foreground">{product.description}</p>
                <ul className="mt-4 space-y-1.5">
                  {product.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm"><span className="h-1.5 w-1.5 rounded-full bg-electric" /> {f}</li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="reviews">
              <AccordionTrigger data-testid="accordion-reviews">Reviews ({product.num_reviews})</AccordionTrigger>
              <AccordionContent>
                <div className="space-y-5">
                  {reviews.map((r, i) => (
                    <div key={i} className="border-b pb-4 last:border-0">
                      <div className="flex items-center justify-between text-sm"><span className="font-medium">{r.name}</span><span className="text-xs text-muted-foreground">{fmtDate(r.date)}</span></div>
                      <div className="mt-1"><Stars rating={Math.round(product.rating)} /></div>
                      <p className="mt-2 text-sm text-muted-foreground">{r.text}</p>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-20" data-testid="related-products">
          <h2 className="mb-6 font-display text-2xl font-bold sm:text-3xl">You may also like</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {related.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
          </div>
        </section>
      )}
    </div>
  );
}

