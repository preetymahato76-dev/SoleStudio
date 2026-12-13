import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Camera, CheckCircle2, Footprints, Sparkles, Upload } from "lucide-react";
import API, { fileUrl } from "@/lib/api";
import ProductCard from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";

const CATEGORY_IMAGES = {
  sneakers: "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=800&q=85",
  sports: "https://images.unsplash.com/photo-1637437757614-6491c8e915b5?w=800&q=85",
  casual: "https://images.unsplash.com/photo-1792955104581-ca1a0afe41b2?w=800&q=85",
  formal: "https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=800&q=85",
  heels: "https://images.unsplash.com/photo-1535043934128-cf0b28d52f95?w=800&q=85",
  boots: "https://images.unsplash.com/photo-1605733160314-4fc7dac4bb16?w=800&q=85",
  sandals: "https://images.unsplash.com/photo-1515965230482-0b9b46fbee14?w=800&q=85",
};

const REVIEWS = [
  { name: "Ananya R.", text: "The virtual try-on is unreal. I saw the stilettos on my own feet before ordering — and they fit exactly like the preview said.", item: "Scarlet Slingback" },
  { name: "Rahul M.", text: "Ordered two pairs, kept both. The size guide plus AI try-on took all the guesswork out of buying shoes online.", item: "Skyline Runner" },
  { name: "Priya S.", text: "Upload a photo, pick a colour, done. My try-on history is basically a lookbook of everything I want next.", item: "Cloud Pulse" },
];

const STEPS = [
  { icon: Upload, title: "Upload or capture", text: "Send a photo of your feet or use your device camera. Your photos stay private and are deletable." },
  { icon: Footprints, title: "Pick any pair", text: "Every style, every colourway — switch shoes without re-uploading your photo." },
  { icon: Sparkles, title: "AI try-on", text: "Real AI generation renders the chosen shoe on your feet while preserving your original photo." },
];

function Row({ title, link, items }) {
  if (!items?.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6" data-testid={`home-row-${title.toLowerCase().replace(/\s+/g, "-")}`}>
      <div className="mb-6 flex items-end justify-between">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">{title}</h2>
        <Link to={link} className="group flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.18em] text-electric">
          View all <ArrowRight size={14} className="transition group-hover:translate-x-1" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items.slice(0, 4).map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
      </div>
    </section>
  );
}

export default function HomePage() {
  const [featured, setFeatured] = useState(null);
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    API.get("/products/featured").then(({ data }) => setFeatured(data)).catch(() => setFeatured({ trending: [], new_arrivals: [], best_sellers: [] }));
  }, []);

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
          <div>
            <p className="eyebrow fade-up">AI Virtual Try-On · Men & Women</p>
            <h1 className="fade-up mt-5 font-display text-5xl font-bold leading-[0.98] sm:text-6xl lg:text-7xl" style={{ animationDelay: "80ms" }} data-testid="home-hero-heading">
              Find Your Perfect Pair.
              <br />
              <span className="electric-underline">Try Before</span> You Buy.
            </h1>
            <p className="fade-up mt-6 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg" style={{ animationDelay: "160ms" }}>
              Upload a photo or use your camera, choose any shoe, and see it rendered on your own feet by real AI — before you spend a rupee.
            </p>
            <div className="fade-up mt-8 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
              <Button size="lg" data-testid="hero-cta-shop" onClick={() => navigate("/shop")} className="rounded-full bg-ink px-7 text-white hover:bg-black">
                Shop the Collection <ArrowRight size={16} className="ml-1" />
              </Button>
              <Button size="lg" variant="outline" data-testid="hero-cta-tryon" onClick={() => navigate("/virtual-try-on")} className="rounded-full border-2 border-ink px-7 font-medium hover:bg-ink hover:text-white">
                <Camera size={16} className="mr-1" /> Try Shoes Virtually
              </Button>
            </div>
            <div className="fade-up mt-10 flex gap-8" style={{ animationDelay: "320ms" }}>
              {[["40+", "Styles in studio"], ["2 min", "Average try-on"], ["4.6★", "Avg. rating"]].map(([n, l]) => (
                <div key={l}>
                  <p className="font-display text-2xl font-bold">{n}</p>
                  <p className="eyebrow mt-1">{l}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="absolute -right-6 -top-6 h-40 w-40 rounded-full bg-electric/15 blur-2xl" />
            <div className="img-zoom-wrap grain relative overflow-hidden rounded-lg">
              <img
                src="https://images.unsplash.com/photo-1656164753657-8ff832063a71?w=1400&q=85"
                alt="Premium sneaker studio"
                className="aspect-[4/4.4] w-full object-cover"
                data-testid="home-hero-image"
              />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-md bg-ink/85 px-4 py-3 backdrop-blur-sm">
                <div className="flex items-center gap-2 text-sm text-white">
                  <Sparkles size={15} className="text-electric" /> AI try-on · real generation, never faked
                </div>
                {!user && <Button size="sm" className="bg-electric hover:bg-blue-700" data-testid="hero-tryon-badge" onClick={() => navigate("/virtual-try-on")}>Try it</Button>}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6" data-testid="home-categories">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">Shop by category</h2>
          <Link to="/shop" className="font-mono text-[11px] uppercase tracking-[0.18em] text-electric">All</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {Object.entries(CATEGORY_IMAGES).map(([cat, img], i) => (
            <Link key={cat} to={`/shop?category=${cat}`} data-testid={`home-category-${cat}`} className="fade-up group relative aspect-[3/4] overflow-hidden rounded-md" style={{ animationDelay: `${i * 50}ms` }}>
              <img src={img} alt={cat} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <span className="absolute bottom-3 left-3 font-mono text-[11px] uppercase tracking-[0.2em] text-white">{cat}</span>
            </Link>
          ))}
        </div>
      </section>

      {featured === null ? (
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-10 sm:grid-cols-4 sm:px-6">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="aspect-[4/5] rounded-md" />)}
        </div>
      ) : (
        <>
          <Row title="Trending now" link="/shop?sort=popular" items={featured.trending} />
          <Row title="New arrivals" link="/shop?sort=newest" items={featured.new_arrivals} />
          <Row title="Best sellers" link="/shop" items={featured.best_sellers} />
        </>
      )}

      {/* HOW IT WORKS */}
      <section className="ink grain relative my-14">
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6" data-testid="home-how-it-works">
          <p className="eyebrow !text-white/50">How it works</p>
          <h2 className="mt-3 max-w-xl font-display text-3xl font-bold sm:text-4xl">From photo to perfect fit in three steps</h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="fade-up" style={{ animationDelay: `${i * 120}ms` }}>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-electric/20 p-3 text-electric"><s.icon size={20} /></span>
                  <span className="font-mono text-sm text-white/40">0{i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-white">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{s.text}</p>
              </div>
            ))}
          </div>
          <Button className="mt-12 rounded-full bg-electric px-7 hover:bg-blue-700" data-testid="how-it-works-cta" onClick={() => navigate("/virtual-try-on")}>
            Start your try-on <ArrowRight size={16} className="ml-1" />
          </Button>
        </div>
      </section>

      {/* REVIEWS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6" data-testid="home-reviews">
        <p className="eyebrow">Reviews</p>
        <h2 className="mt-3 font-display text-3xl font-bold">Worn. Tried. Loved.</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {REVIEWS.map((r, i) => (
            <div key={r.name} className="fade-up rounded-md border bg-card p-6" style={{ animationDelay: `${i * 100}ms` }}>
              <div className="flex gap-0.5">{[...Array(5)].map((_, s) => <CheckCircle2 key={s} size={14} className="text-electric" />)}</div>
              <p className="mt-4 text-sm leading-relaxed">“{r.text}”</p>
              <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{r.name} · tried {r.item}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
