import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Package, XCircle } from "lucide-react";
import API, { apiError } from "@/lib/api";
import { inr, fmtDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const STATUS_STYLE = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-blue-100 text-blue-800",
  shipped: "bg-violet-100 text-violet-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
  refunded: "bg-stone-200 text-stone-700",
};

const CANCELLABLE = ["pending", "confirmed"];

export default function OrdersPage() {
  const [orders, setOrders] = useState(null);
  const [viewing, setViewing] = useState(null);
  const navigate = useNavigate();

  const load = () => API.get("/orders").then(({ data }) => setOrders(data.orders)).catch((e) => toast.error(apiError(e)));
  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    try {
      await API.post(`/orders/${id}/cancel`);
      toast.success("Order cancelled — any payment is refunded to test credit");
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  if (orders === null)
    return <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6"><div className="h-40 animate-pulse rounded-md bg-secondary" /></div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="eyebrow">Everything you've ordered</p>
      <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="orders-heading">My Orders</h1>

      {orders.length === 0 ? (
        <div className="mt-10 rounded-md border border-dashed py-24 text-center" data-testid="orders-empty">
          <Package size={32} className="mx-auto text-muted-foreground" />
          <p className="mt-4 font-display text-xl">No orders yet</p>
          <Button className="mt-6 rounded-full bg-ink" onClick={() => navigate("/shop")}>Start shopping</Button>
        </div>
      ) : (
        <div className="mt-10 space-y-4" data-testid="orders-list">
          {orders.map((o) => (
            <div key={o.id} className="fade-up rounded-md border bg-card p-5" data-testid={`order-card-${o.id}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-medium" data-testid={`order-id-${o.id}`}>#{o.id.slice(0, 8).toUpperCase()}</p>
                  <p className="text-xs text-muted-foreground">{fmtDateTime(o.created_at)} · {o.items.length} item{o.items.length > 1 ? "s" : ""}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={STATUS_STYLE[o.status]} data-testid={`order-status-${o.id}`}>{o.status}</Badge>
                  <Badge className={STATUS_STYLE[o.payment_status]} data-testid={`order-payment-${o.id}`}>{o.payment_status === "paid" ? "paid (test)" : o.payment_status}</Badge>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3">
                {o.items.slice(0, 4).map((it, i) => (
                  <img key={i} src={it.image} alt={it.name} className="h-14 w-12 rounded-sm object-cover" title={`${it.name} · ${it.size} · ${it.color}`} />
                ))}
                {o.items.length > 4 && <span className="text-xs text-muted-foreground">+{o.items.length - 4} more</span>}
                <span className="ml-auto font-display text-lg font-bold" data-testid={`order-total-${o.id}`}>{inr(o.total)}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" className="rounded-full" onClick={() => setViewing(o)} data-testid={`order-details-${o.id}`}>Details</Button>
                {CANCELLABLE.includes(o.status) && (
                  <Button size="sm" variant="ghost" className="rounded-full text-destructive" onClick={() => cancel(o.id)} data-testid={`order-cancel-${o.id}`}>
                    <XCircle size={13} className="mr-1" /> Cancel order
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!viewing} onOpenChange={(v) => !v && setViewing(null)}>
        <DialogContent className="max-w-lg" data-testid="order-details-dialog">
          <DialogHeader><DialogTitle>Order #{viewing?.id.slice(0, 8).toUpperCase()}</DialogTitle></DialogHeader>
          {viewing && (
            <div className="space-y-4 text-sm">
              {viewing.items.map((it, i) => (
                <div key={i} className="flex items-center gap-3 border-b pb-3">
                  <img src={it.image} alt={it.name} className="h-14 w-12 rounded-sm object-cover" />
                  <div className="flex-1">
                    <p className="font-medium">{it.name}</p>
                    <p className="text-xs text-muted-foreground">{it.brand} · size {it.size} · {it.color} · ×{it.qty}</p>
                  </div>
                  <span>{inr(it.line_total)}</span>
                </div>
              ))}
              <dl className="space-y-1.5">
                <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{inr(viewing.subtotal)}</dd></div>
                {viewing.discount > 0 && <div className="flex justify-between text-green-600"><dt>Discount {viewing.coupon_code}</dt><dd>−{inr(viewing.discount)}</dd></div>}
                <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd>{viewing.delivery === 0 ? "Free" : inr(viewing.delivery)}</dd></div>
                <div className="flex justify-between pt-1 font-semibold"><dt>Total</dt><dd>{inr(viewing.total)}</dd></div>
              </dl>
              {viewing.address && (
                <div className="rounded-sm bg-secondary p-3 text-xs text-muted-foreground" data-testid="order-address">
                  <p className="font-medium text-foreground">Delivering to</p>
                  {viewing.address.full_name}, {viewing.address.line1}, {viewing.address.city}, {viewing.address.state} — {viewing.address.pin} · {viewing.address.phone}
                </div>
              )}
              <p className="text-xs text-muted-foreground">Payment: {viewing.provider} mode {viewing.payment_id ? `· ref ${viewing.payment_id}` : ""}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
