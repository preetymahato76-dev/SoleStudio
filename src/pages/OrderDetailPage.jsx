import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MapPin, Package } from "lucide-react";
import API, { apiError, fileUrl } from "@/lib/api";
import { fmtDateTime, inr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import OrderTimeline, { orderStatusLabel } from "@/components/OrderTimeline";

const STATUS_STYLE = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-blue-100 text-blue-800",
  processing: "bg-sky-100 text-sky-800",
  shipped: "bg-violet-100 text-violet-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
};

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    API.get(`/orders/${id}`)
      .then(({ data }) => active && setOrder(data.order))
      .catch((e) => active && setError(apiError(e, "We couldn't load this order.")));
    return () => { active = false; };
  }, [id]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6" data-testid="order-detail-error">
        <p className="eyebrow">Order unavailable</p>
        <h1 className="mt-2 font-display text-3xl font-bold">We couldn’t find that order</h1>
        <p className="mt-3 text-sm text-muted-foreground">It may not belong to your account, or the link may be incorrect.</p>
        <Button asChild className="mt-6 rounded-full bg-ink"><Link to="/orders">Back to My Orders</Link></Button>
      </div>
    );
  }

  if (!order) return <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6"><div className="h-40 animate-pulse rounded-md bg-secondary" /></div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6" data-testid="order-detail">
      <Button asChild variant="ghost" className="-ml-3 rounded-full"><Link to="/orders"><ArrowLeft size={15} className="mr-2" /> My Orders</Link></Button>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Order placed {fmtDateTime(order.created_at)}</p>
          <h1 className="mt-2 break-all font-display text-3xl font-bold sm:text-4xl" data-testid="order-detail-id">#{order.id}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className={STATUS_STYLE[order.status] || ""} data-testid="order-detail-status">{orderStatusLabel(order.status)}</Badge>
          <Badge variant="outline" data-testid="order-detail-payment">Payment · {order.payment_status === "paid" ? `Paid${order.provider === "test" ? " (test)" : ""}` : order.payment_status}</Badge>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-8">
          <section className="rounded-md border bg-card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><Package size={18} /> Items</h2>
            <div className="mt-5 divide-y">
              {order.items.map((item, index) => (
                <div key={`${item.product_id}-${item.size}-${index}`} className="flex gap-4 py-4 first:pt-0 last:pb-0" data-testid={`order-line-${index}`}>
                  <img src={fileUrl(item.image)} alt={item.name} className="h-20 w-16 shrink-0 rounded-sm bg-secondary object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{item.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{item.brand} · Size {item.size} · {item.color}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Qty {item.qty} × {inr(item.price)}</p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold">{inr(item.line_total)}</p>
                </div>
              ))}
            </div>
            <dl className="mt-5 space-y-2 border-t pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{inr(order.subtotal)}</dd></div>
              {order.discount > 0 && <div className="flex justify-between text-green-700"><dt>Discount {order.coupon_code}</dt><dd>−{inr(order.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd>{order.delivery ? inr(order.delivery) : "Free"}</dd></div>
              <div className="flex justify-between border-t pt-3 font-display text-lg font-bold"><dt>Total</dt><dd data-testid="order-detail-total">{inr(order.total)}</dd></div>
            </dl>
          </section>

          <section className="rounded-md border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-2 font-display text-xl font-semibold"><MapPin size={18} /> Delivery address</div>
            <div className="mt-4 text-sm leading-6 text-muted-foreground">
              <p className="font-medium text-foreground">{order.address?.full_name}</p>
              <p>{order.address?.line1}</p>
              <p>{order.address?.city}, {order.address?.state} {order.address?.pin}</p>
              <p>{order.address?.phone} · {order.address?.email}</p>
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-md border bg-card p-5 sm:p-6">
          <OrderTimeline status={order.status} history={order.status_history} />
        </aside>
      </div>
    </div>
  );
}
