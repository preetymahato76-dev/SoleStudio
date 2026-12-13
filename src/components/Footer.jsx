import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Instagram, Twitter, Youtube, Facebook } from "lucide-react";
import API, { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function Footer() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const subscribe = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await API.post("/newsletter", { email });
      toast.success(data.message);
      setEmail("");
    } catch (err) {
      toast.error(apiError(err, "Please enter a valid email"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <footer className="ink grain relative mt-24">
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div>
            <Link to="/" className="font-display text-2xl font-bold">
              SoleStudio<span className="text-electric">.</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
              AI-powered virtual try-on for footwear. See every style on your own feet before it ever reaches your door.
            </p>
            <div className="mt-6 flex gap-3">
              {[Instagram, Twitter, Youtube, Facebook].map((Icon, i) => (
                <a key={i} href="#" aria-label="Social link" data-testid={`footer-social-${i}`} className="rounded-full border border-white/20 p-2 transition hover:border-electric hover:text-electric">
                  <Icon size={15} />
                </a>
              ))}
            </div>
          </div>

          <div>
            <p className="eyebrow !text-white/50">Shop</p>
            <ul className="mt-4 space-y-2.5 text-sm text-white/70">
              {[["All Shoes", "/shop"], ["Men", "/men"], ["Women", "/women"], ["Sneakers", "/shop?category=sneakers"], ["Heels", "/shop?category=heels"], ["Boots", "/shop?category=boots"]].map(([l, to]) => (
                <li key={l}><Link to={to} className="transition hover:text-electric" data-testid={`footer-link-${l.toLowerCase().replace(/\s+/g, "-")}`}>{l}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow !text-white/50">Company</p>
            <ul className="mt-4 space-y-2.5 text-sm text-white/70">
              {[["About", "/about"], ["Virtual Try-On", "/virtual-try-on"], ["Try-On History", "/try-on-history"], ["FAQ", "/faq"], ["Contact", "/contact"]].map(([l, to]) => (
                <li key={l}><Link to={to} className="transition hover:text-electric">{l}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow !text-white/50">The Drop List</p>
            <p className="mt-4 text-sm text-white/60">New arrivals, early try-on access and members-only pricing. Once a week, no noise.</p>
            <form onSubmit={subscribe} className="mt-4 flex gap-2" data-testid="newsletter-form">
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="border-white/20 bg-white/10 text-white placeholder:text-white/40"
                data-testid="newsletter-email"
              />
              <Button type="submit" disabled={busy} className="bg-electric hover:bg-blue-700" data-testid="newsletter-submit">
                {busy ? "…" : "Join"}
              </Button>
            </form>
          </div>
        </div>

        <div className="mt-14 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-white/40 sm:flex-row">
          <span>© {new Date().getFullYear()} SoleStudio. All rights reserved.</span>
          <span>Test checkout mode — no real payments are processed.</span>
        </div>
      </div>
    </footer>
  );
}
