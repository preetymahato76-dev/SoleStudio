import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, ChevronLeft, ChevronRight, Package, XCircle } from "lucide-react";
import API, { apiError, fileUrl } from "@/lib/api";
import { inr, fmtDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { orderStatusLabel } from "@/components/OrderTimeline";

const STATUS_STYLE = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-blue-100 text-blue-800",
  processing: "bg-sky-100 text-sky-800",
  shipped: "bg-violet-100 text-violet-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
};

const CANCELLABLE = ["pending", "confirmed"];

export default function OrdersPage() {
  const [orders, setOrders] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const navigate = useNavigate();

  const load = useCallback(() => API.get("/orders", { params: { skip: page * 50, limit: 50 } }).then(({ data }) => {
    setOrders(data.orders);
    setTotal(data.total);
  }).catch((e) => toast.error(apiError(e))), [page]);
  useEffect(() => { load(); }, [load]);

  const cancel = async (id) => {
    try {
      await API.post(`/orders/${id}/cancel`);
      toast.success("Order cancelled");
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  if (orders === null)
    return <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6"><div className="h-40 animate-pulse rounded-md bg-secondary" /></div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="eyebrow">Your SoleStudio purchases</p>
      <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="orders-heading">My Orders</h1>

      {orders.length === 0 ? (
        <div className="mt-10 rounded-md border border-dashed py-24 text-center" data-testid="orders-empty">
          <Package size={32} className="mx-auto text-muted-foreground" />
          <p className="mt-4 font-display text-xl">No orders yet</p>
          <p className="mt-2 text-sm text-muted-foreground">Your next favorite pair is waiting.</p>
          <Button className="mt-6 rounded-full bg-ink" onClick={() => navigate("/shop")}>Start shopping</Button>
        </div>
      ) : (
        <div className="mt-10 space-y-4" data-testid="orders-list">
          {orders.map((o) => (
            <article key={o.id} className="fade-up rounded-md border bg-card p-5 sm:p-6" data-testid={`order-card-${o.id}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-all font-mono text-xs font-medium sm:text-sm" data-testid={`order-id-${o.id}`}>#{o.id}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{fmtDateTime(o.created_at)} · {o.items.length} item{o.items.length === 1 ? "" : "s"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={STATUS_STYLE[o.status]} data-testid={`order-status-${o.id}`}>{orderStatusLabel(o.status)}</Badge>
                  <Badge className={o.payment_status === "paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"} data-testid={`order-payment-${o.id}`}>{o.payment_status === "paid" && o.provider === "test" ? "Paid (test)" : o.payment_status}</Badge>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3">
                {o.items.slice(0, 4).map((it, i) => (
                  <img key={i} src={fileUrl(it.image)} alt={it.name} className="h-14 w-12 rounded-sm object-cover" title={`${it.name} · ${it.size} · ${it.color}`} />
                ))}
                {o.items.length > 4 && <span className="text-xs text-muted-foreground">+{o.items.length - 4} more</span>}
                <span className="ml-auto font-display text-lg font-bold" data-testid={`order-total-${o.id}`}>{inr(o.total)}</span>
              </div>
              <div className="mt-4 space-y-1 border-t pt-3 text-sm">
                {o.items.map((it, index) => (
                  <p key={`${it.product_id}-${index}`} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{it.name} <span className="text-muted-foreground">× {it.qty}</span></span>
                    <span className="shrink-0 text-muted-foreground">{inr(it.line_total)}</span>
                  </p>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" className="rounded-full" onClick={() => navigate(`/orders/${o.id}`)} data-testid={`order-details-${o.id}`}>Track order <ArrowRight size={13} className="ml-1" /></Button>
                {CANCELLABLE.includes(o.status) && (
                  <Button size="sm" variant="ghost" className="rounded-full text-destructive" onClick={() => cancel(o.id)} data-testid={`order-cancel-${o.id}`}>
                    <XCircle size={13} className="mr-1" /> Cancel order
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {total > 50 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground" data-testid="orders-pagination">
          <span>Showing {page * 50 + 1}–{Math.min((page + 1) * 50, total)} of {total}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((value) => Math.max(value - 1, 0))}><ChevronLeft size={14} /> Previous</Button>
            <Button size="sm" variant="outline" disabled={(page + 1) * 50 >= total} onClick={() => setPage((value) => value + 1)}>Next <ChevronRight size={14} /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
