import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { SlidersHorizontal, X } from "lucide-react";
import API from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";

const SORTS = [
  ["featured", "Featured"],
  ["newest", "Newest"],
  ["popular", "Popularity"],
  ["rating", "Rating"],
  ["price_asc", "Price: Low to High"],
  ["price_desc", "Price: High to Low"],
];

const RATINGS = [["4.5", "4.5★ & above"], ["4.0", "4★ & above"], ["3.5", "3.5★ & above"]];

export default function CatalogPage({ lockedGender = null }) {
  const { search } = useLocation();
  const [params, setParams] = useSearchParams(search);
  const [meta, setMeta] = useState(null);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);

  const filters = useMemo(() => ({
    gender: lockedGender || params.get("gender") || "",
    category: params.get("category") || "",
    brand: params.get("brand") || "",
    size: params.get("size") || "",
    color: params.get("color") || "",
    min_rating: params.get("min_rating") || "",
    min_price: params.get("min_price") || "",
    max_price: params.get("max_price") || "",
    in_stock: params.get("in_stock") === "1",
    q: params.get("q") || "",
    sort: params.get("sort") || "featured",
  }), [params, lockedGender]);

  useEffect(() => {
    API.get("/products/meta").then(({ data }) => setMeta(data)).catch(() => {});
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== "" && v !== false));
    API.get("/products", { params: { ...clean, limit: 60 } })
      .then(({ data }) => setData(data))
      .catch(() => setData({ items: [], total: 0 }))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(load, [load]);

  const set = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    setParams(next, { replace: true });
  };

  const clearAll = () => {
    const next = new URLSearchParams();
    if (filters.sort !== "featured") next.set("sort", filters.sort);
    if (filters.q) next.set("q", filters.q);
    setParams(next, { replace: true });
  };

  const activeCount = ["category", "brand", "size", "color", "min_rating", "min_price", "max_price", "in_stock"].filter((k) => filters[k]).length + (filters.gender && !lockedGender ? 1 : 0);

  const FilterPanel = (
    <div className="space-y-7" data-testid="catalog-filters">
      {!lockedGender && (
        <div>
          <Label className="eyebrow">Gender</Label>
          <div className="mt-3 flex flex-wrap gap-2">
            {["men", "women"].map((g) => (
              <button key={g} data-testid={`filter-gender-${g}`} onClick={() => set("gender", filters.gender === g ? "" : g)}
                className={`rounded-full border px-4 py-1.5 font-mono text-xs uppercase tracking-wider transition ${filters.gender === g ? "border-ink bg-ink text-white" : "hover:border-ink"}`}>
                {g}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <Label className="eyebrow">Category</Label>
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {(meta?.categories || []).map((c) => (
            <label key={c} className="flex cursor-pointer items-center gap-2 text-sm capitalize" data-testid={`filter-category-${c}`}>
              <Checkbox checked={filters.category === c} onCheckedChange={(v) => set("category", v ? c : "")} />
              {c}
            </label>
          ))}
        </div>
      </div>

      <div>
        <Label className="eyebrow">Brand</Label>
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {(meta?.brands || []).map((b) => (
            <label key={b} className="flex cursor-pointer items-center gap-2 text-sm" data-testid={`filter-brand-${b.toLowerCase().replace(/\s+/g, "-")}`}>
              <Checkbox checked={filters.brand === b} onCheckedChange={(v) => set("brand", v ? b : "")} />
              {b}
            </label>
          ))}
        </div>
      </div>

      <div>
        <Label className="eyebrow">Price (₹)</Label>
        <div className="mt-3 flex items-center gap-2">
          <Input type="number" placeholder={String(meta?.price_range?.min ?? 0)} value={filters.min_price} onChange={(e) => set("min_price", e.target.value)} data-testid="filter-min-price" className="h-9" />
          <span className="text-muted-foreground">–</span>
          <Input type="number" placeholder={String(meta?.price_range?.max ?? 9999)} value={filters.max_price} onChange={(e) => set("max_price", e.target.value)} data-testid="filter-max-price" className="h-9" />
        </div>
      </div>

      <div>
        <Label className="eyebrow">Size (US)</Label>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(meta?.sizes || []).map((s) => (
            <button key={s} data-testid={`filter-size-${s}`} onClick={() => set("size", filters.size === s ? "" : s)}
              className={`h-8 w-9 rounded-sm border font-mono text-xs transition ${filters.size === s ? "border-ink bg-ink text-white" : "hover:border-ink"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label className="eyebrow">Colour</Label>
        <div className="mt-3 flex flex-wrap gap-2">
          {(meta?.colors || []).map((c) => (
            <button key={c.name} title={c.name} data-testid={`filter-color-${c.name.toLowerCase().replace(/\s+/g, "-")}`} onClick={() => set("color", filters.color === c.name ? "" : c.name)}
              className={`h-7 w-7 rounded-full border-2 transition ${filters.color === c.name ? "border-electric scale-110" : "border-border hover:border-ink"}`}
              style={{ background: c.hex }} aria-label={c.name} />
          ))}
        </div>
      </div>

      <div>
        <Label className="eyebrow">Rating</Label>
        <div className="mt-3 flex flex-wrap gap-2">
          {RATINGS.map(([v, l]) => (
            <button key={v} data-testid={`filter-rating-${v}`} onClick={() => set("min_rating", filters.min_rating === v ? "" : v)}
              className={`rounded-full border px-3 py-1 text-xs transition ${filters.min_rating === v ? "border-ink bg-ink text-white" : "hover:border-ink"}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm" data-testid="filter-in-stock">
        <Checkbox checked={filters.in_stock} onCheckedChange={(v) => set("in_stock", v ? "1" : "")} />
        In stock only
      </label>

      {activeCount > 0 && (
        <Button variant="ghost" size="sm" onClick={clearAll} data-testid="filters-clear" className="text-destructive">
          <X size={14} className="mr-1" /> Clear all filters
        </Button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{lockedGender ? `${lockedGender}'s collection` : "The full catalogue"}</p>
          <h1 className="mt-2 font-display text-4xl font-bold capitalize sm:text-5xl" data-testid="catalog-title">
            {lockedGender ? `${lockedGender}'s Shoes` : "Shop All Shoes"}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-xs text-muted-foreground sm:block" data-testid="catalog-count">{data.total} styles</span>
          <Select value={filters.sort} onValueChange={(v) => set("sort", v)}>
            <SelectTrigger className="w-44" data-testid="catalog-sort">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" className="lg:hidden" data-testid="filters-mobile-open">
                <SlidersHorizontal size={15} className="mr-1" /> Filters{activeCount > 0 ? ` (${activeCount})` : ""}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 overflow-y-auto">
              <h2 className="mb-6 font-display text-xl font-bold">Filters</h2>
              {FilterPanel}
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">{FilterPanel}</aside>
        <div>
          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="aspect-[4/5] rounded-md" />)}
            </div>
          ) : data.items.length === 0 ? (
            <div className="rounded-md border border-dashed py-24 text-center" data-testid="catalog-empty">
              <p className="font-display text-xl">No styles match those filters</p>
              <p className="mt-2 text-sm text-muted-foreground">Try widening your price range or clearing a filter.</p>
              <Button variant="outline" size="sm" className="mt-6" onClick={clearAll}>Clear filters</Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3" data-testid="catalog-grid">
              {data.items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
