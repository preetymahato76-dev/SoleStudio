import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import API, { fileUrl } from "@/lib/api";
import { inr } from "@/lib/format";

export default function ProductPicker({ open, onOpenChange, onSelect, title = "Choose a shoe" }) {
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    API.get("/products", { params: { limit: 60, in_stock: true, sort: "popular", ...(q ? { q } : {}) } })
      .then(({ data }) => setProducts(data.items))
      .catch(() => setProducts([]));
  }, [open, q]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl" data-testid="product-picker-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Pick any style from the collection — you can change it later without re-uploading your photo.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sneakers, heels, boots…" className="pl-9" data-testid="product-picker-search" />
        </div>
        <div className="grid max-h-[55vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
          {products.map((p) => (
            <button
              key={p.id}
              data-testid={`picker-item-${p.id}`}
              onClick={() => {
                onOpenChange(false);
                onSelect(p);
              }}
              className="group rounded-md border p-2 text-left transition hover:border-electric"
            >
              <div className="aspect-square overflow-hidden rounded-sm bg-secondary">
                <img src={fileUrl(p.images[0])} alt={p.name} className="h-full w-full object-cover transition group-hover:scale-105" />
              </div>
              <p className="eyebrow mt-2">{p.brand}</p>
              <p className="truncate text-sm font-medium">{p.name}</p>
              <p className="text-xs text-muted-foreground">{inr(p.price)}</p>
            </button>
          ))}
          {products.length === 0 && <p className="col-span-full py-8 text-center text-sm text-muted-foreground">No styles found.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
