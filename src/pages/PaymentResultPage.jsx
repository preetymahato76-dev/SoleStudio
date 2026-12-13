import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Package, XCircle } from "lucide-react";
import API, { apiError } from "@/lib/api";
import { inr, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";

export default function PaymentResultPage({ ok = false }) {
  const [params] = useSearchParams();
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState("");
  const navigate = useNavigate();
  const orderId = params.get("orderId");

  useEffect(() => {
    if (orderId) API.get(`/orders/${orderId}`).then(({ data }) => setOrder(data.order)).catch((e) => setErr(apiError(e)));
  }, [orderId]);

  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6" data-testid={ok ? "payment-success" : "payment-cancel"}>
      {ok ? (
        <>
          <CheckCircle2 size={48} className="mx-auto text-green-600" />
          <h1 className="mt-6 font-display text-4xl font-bold">Order confirmed</h1>
          {order ? (
            <div className="mt-6 rounded-md border bg-card p-6 text-left text-sm" data-testid="success-order-card">
              <div className="flex justify-between"><span className="text-muted-foreground">Order ID</span><span className="font-mono" data-testid="success-order-id">{order.id.slice(0, 8).toUpperCase()}</span></div>
              <div className="mt-2 flex justify-between"><span className="text-muted-foreground">Placed on</span><span>{fmtDate(order.created_at)}</span></div>
              <div className="mt-2 flex justify-between"><span className="text-muted-foreground">Payment</span><span className="font-medium text-green-600">Paid (test mode)</span></div>
              <div className="mt-2 flex justify-between"><span className="text-muted-foreground">Total</span><span className="font-medium">{inr(order.total)}</span></div>
              <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">Test checkout — no real payment was processed. Your order moves to “Confirmed” and appears in Orders.</p>
            </div>
          ) : err ? <p className="mt-4 text-sm text-destructive">{err}</p> : null}
          <div className="mt-8 flex justify-center gap-3">
            <Button className="rounded-full bg-ink" data-testid="success-view-orders" onClick={() => navigate("/orders")}>View my orders</Button>
            <Button variant="outline" className="rounded-full border-2 border-ink" data-testid="success-continue" onClick={() => navigate("/shop")}>Keep shopping</Button>
          </div>
        </>
      ) : (
        <>
          <XCircle size={48} className="mx-auto text-amber-500" />
          <h1 className="mt-6 font-display text-4xl font-bold">Payment not completed</h1>
          <p className="mt-4 text-muted-foreground">No money has moved and your cart is safe. You can retry the checkout whenever you're ready.</p>
          <div className="mt-8 flex justify-center gap-3">
            <Button className="rounded-full bg-ink" data-testid="cancel-back-cart" onClick={() => navigate("/cart")}><Package size={16} className="mr-2" /> Back to cart</Button>
          </div>
        </>
      )}
    </div>
  );
}
