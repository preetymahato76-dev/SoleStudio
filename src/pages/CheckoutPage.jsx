import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ShieldCheck, FlaskConical } from "lucide-react";
import API, { apiError } from "@/lib/api";
import { inr } from "@/lib/format";
import { useStore } from "@/context/StoreContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

const STATES = ["Andhra Pradesh", "Assam", "Bihar", "Chhattisgarh", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand", "West Bengal"];

export default function CheckoutPage() {
  const { cart, refreshCart } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", line1: "", city: "", state: "", pin: "" });
  const [addresses, setAddresses] = useState([]);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    API.get("/profile").then(({ data }) => {
      setAddresses(data.addresses);
      setForm((f) => ({
        ...f,
        full_name: f.full_name || data.user.name || "",
        email: f.email || data.user.email || "",
        phone: f.phone || data.user.phone || "",
      }));
      const first = data.addresses[0];
      if (first) setForm((f) => ({ ...f, line1: first.line1, city: first.city, state: first.state, pin: first.pin, phone: first.phone || f.phone }));
    }).catch(() => {});
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const items = cart.items || [];

  if (items.length === 0)
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center" data-testid="checkout-empty">
        <h1 className="font-display text-3xl font-bold">Nothing to check out</h1>
        <p className="mt-3 text-muted-foreground">Your cart is empty. Add a pair first.</p>
        <Button className="mt-6 rounded-full bg-ink" onClick={() => navigate("/shop")}>Back to shopping</Button>
      </div>
    );

  const placeOrder = async () => {
    setPlacing(true);
    let orderId;
    try {
      const { data: orderData } = await API.post("/orders", { address: form, save_address: true });
      orderId = orderData.order.id;
      refreshCart();
    } catch (e) {
      toast.error(apiError(e, "Could not place the order. Please check your details."));
      setPlacing(false);
      return;
    }

    try {
      await API.post("/payments/checkout", { order_id: orderId });
      toast.success("Order confirmed — test payment recorded");
      navigate(`/payment/success?orderId=${orderId}`);
    } catch (e) {
      toast.error(`Your order was saved, but payment is still pending. ${apiError(e, "Please check My Orders.")}`);
      navigate(`/orders/${orderId}`);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="eyebrow">Secure checkout</p>
      <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="checkout-heading">Checkout</h1>

      <Alert className="mt-6 border-blue-200 bg-blue-50" data-testid="checkout-test-banner">
        <FlaskConical className="text-electric" />
        <AlertDescription>
          <span className="font-medium">Test checkout mode.</span> Development environment — no real payment is processed and no card is charged. Orders are recorded with a clearly-marked test payment.
        </AlertDescription>
      </Alert>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          {addresses.length > 0 && (
            <div className="mb-6">
              <Label className="eyebrow">Use a saved address</Label>
              <Select onValueChange={(v) => { const a = addresses[Number(v)]; setForm((f) => ({ ...f, full_name: a.full_name, line1: a.line1, city: a.city, state: a.state, pin: a.pin, phone: a.phone || f.phone })); }}>
                <SelectTrigger className="mt-2 w-full" data-testid="checkout-saved-address"><SelectValue placeholder="Choose a saved address" /></SelectTrigger>
                <SelectContent>
                  {addresses.map((a, i) => <SelectItem key={a.id} value={String(i)}>{a.label} — {a.line1}, {a.city}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["full_name", "Full name", "text", "checkout-name", true],
              ["email", "Email", "email", "checkout-email", true],
              ["phone", "Phone", "tel", "checkout-phone", true],
              ["pin", "PIN code", "text", "checkout-pin", true],
            ].map(([k, label, type, testid, half]) => (
              <div key={k} className={half ? "" : "sm:col-span-2"}>
                <Label className="text-sm font-medium">{label}</Label>
                <Input type={type} required value={form[k]} onChange={set(k)} className="mt-1.5" data-testid={testid} />
              </div>
            ))}
            <div className="sm:col-span-2">
              <Label className="text-sm font-medium">Address</Label>
              <Input required value={form.line1} onChange={set("line1")} placeholder="Flat / street / locality" className="mt-1.5" data-testid="checkout-address" />
            </div>
            <div>
              <Label className="text-sm font-medium">City</Label>
              <Input required value={form.city} onChange={set("city")} className="mt-1.5" data-testid="checkout-city" />
            </div>
            <div>
              <Label className="text-sm font-medium">State</Label>
              <Select value={form.state} onValueChange={(v) => setForm((f) => ({ ...f, state: v }))}>
                <SelectTrigger className="mt-1.5 w-full" data-testid="checkout-state"><SelectValue placeholder="Select state" /></SelectTrigger>
                <SelectContent>{STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="h-fit rounded-md border bg-card p-6" data-testid="checkout-summary">
          <h2 className="font-display text-xl font-bold">Order summary</h2>
          <div className="mt-4 max-h-56 space-y-3 overflow-y-auto pr-1">
            {items.map((it, i) => (
              <div key={i} className="flex items-center gap-3">
                <img src={it.image} alt={it.name} className="h-12 w-10 rounded-sm object-cover" />
                <div className="flex-1 text-sm">
                  <p className="font-medium leading-tight">{it.name}</p>
                  <p className="text-xs text-muted-foreground">{it.size} · {it.color} · ×{it.qty}</p>
                </div>
                <span className="text-sm">{inr(it.line_total)}</span>
              </div>
            ))}
          </div>
          <dl className="mt-5 space-y-2.5 border-t pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd data-testid="checkout-subtotal">{inr(cart.subtotal)}</dd></div>
            {cart.discount > 0 && <div className="flex justify-between text-green-600"><dt>Discount {cart.coupon_code}</dt><dd data-testid="checkout-discount">−{inr(cart.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd data-testid="checkout-delivery">{cart.delivery === 0 ? "Free" : inr(cart.delivery)}</dd></div>
            <div className="flex justify-between border-t pt-3 font-display text-lg font-bold"><dt>Total</dt><dd data-testid="checkout-total">{inr(cart.total)}</dd></div>
          </dl>
          <Button size="lg" className="mt-6 w-full rounded-full bg-electric" data-testid="checkout-place-order" disabled={placing} onClick={placeOrder}>
            {placing ? "Placing order…" : `Place order & pay ${inr(cart.total)}`}
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck size={13} /> Test payment — clearly labelled in development</p>
        </div>
      </div>
    </div>
  );
}
