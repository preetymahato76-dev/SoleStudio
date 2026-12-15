import { Check, Circle, X } from "lucide-react";
import { fmtDateTime } from "@/lib/format";

const STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"];
const LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const orderStatusLabel = (status) => LABELS[status] || status;

export default function OrderTimeline({ status, history = [] }) {
  const currentIndex = STEPS.indexOf(status);
  const events = Array.isArray(history) ? history : [];
  const displayedIndex = status === "cancelled"
    ? Math.max(STEPS.indexOf([...events].reverse().find((event) => event.status !== "cancelled")?.status), 0)
    : currentIndex;
  const timeFor = (step) => {
    const event = [...events].reverse().find((item) => item.status === step);
    return event?.at ? fmtDateTime(event.at) : "";
  };

  return (
    <section aria-label="Order progress" data-testid="order-progress">
      <h2 className="font-display text-lg font-semibold">Order progress</h2>
      <ol className="mt-5 space-y-0">
        {STEPS.map((step, index) => {
          const complete = displayedIndex >= index;
          const active = status === step;
          return (
            <li key={step} className="relative min-h-16 border-l border-border pl-8 last:min-h-0 last:border-transparent">
              <span className={`absolute -left-[9px] top-0 flex h-[18px] w-[18px] items-center justify-center rounded-full border ${complete ? "border-ink bg-ink text-white" : "border-border bg-background text-muted-foreground"}`}>
                {complete ? <Check size={11} strokeWidth={3} /> : <Circle size={7} fill="currentColor" />}
              </span>
              <p className={`text-sm ${active ? "font-semibold text-ink" : complete ? "font-medium" : "text-muted-foreground"}`}>
                {orderStatusLabel(step)}{active ? " · current" : ""}
              </p>
              {timeFor(step) && <p className="mt-1 text-xs text-muted-foreground">{timeFor(step)}</p>}
            </li>
          );
        })}
        {status === "cancelled" && (
          <li className="relative border-l border-transparent pl-8">
            <span className="absolute -left-[9px] top-0 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-destructive text-white"><X size={12} /></span>
            <p className="text-sm font-semibold text-destructive">Cancelled</p>
            {timeFor("cancelled") && <p className="mt-1 text-xs text-muted-foreground">{timeFor("cancelled")}</p>}
          </li>
        )}
      </ol>
    </section>
  );
}
