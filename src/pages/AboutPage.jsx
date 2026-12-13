import { Link } from "react-router-dom";
import { ArrowRight, Footprints, Ruler, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AboutPage() {
  return (
    <div>
      <section className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6">
        <p className="eyebrow">Our story</p>
        <h1 className="mx-auto mt-4 max-w-3xl font-display text-4xl font-bold leading-tight sm:text-6xl" data-testid="about-heading">
          The Future of Shoe Shopping <span className="electric-underline">Starts Here.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          SoleStudio began with a simple frustration: buying shoes online meant guessing. Guessing the fit, guessing the look, guessing whether they're really “you”.
          We replaced the guesswork with a mirror that actually works — your own camera and real AI.
        </p>
      </section>

      <section className="ink grain relative">
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 md:grid-cols-2">
          <div className="img-zoom-wrap overflow-hidden rounded-lg">
            <img src="https://images.unsplash.com/photo-1560769629-975ec94e6a86?w=1200&q=85" alt="SoleStudio collection" className="aspect-[4/3] w-full object-cover" />
          </div>
          <div className="flex flex-col justify-center">
            <h2 className="font-display text-3xl font-bold">Built on honesty, styled for joy</h2>
            <div className="mt-6 space-y-4 text-white/70">
              <p>We work with a tight, deliberate catalogue — six house brands, forty-plus styles — so every pair earns its place on the shelf.</p>
              <p>Our virtual try-on runs on genuine AI image models. When we render a shoe onto your photo, that's a real generation preserving your own photograph — never a mock-up, never a stock swap.</p>
              <p>If a feature can't run — say, AI credentials are missing — we tell you plainly. No faked results, no fake payments, no dark patterns.</p>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-4 text-center">
              {[[["6", "House brands"], ["40+", "Curated styles"], ["100%", "Real AI results"]].flat()]}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          {[
            [Footprints, "Try before you buy", "See any style on your own feet, in any colourway, before ordering — and keep a history of every look."],
            [Ruler, "Fit without fear", "A human size guide plus AI previews means 30-day returns stay rare — because the guesswork is gone."],
            [ShieldCheck, "Privacy first", "Your photos are stored privately, visible only to you, and deletable in one tap. We never train on your data."],
          ].map(([Icon, t, d]) => (
            <div key={t} className="rounded-md border bg-card p-8">
              <Icon size={22} className="text-electric" />
              <h3 className="mt-4 font-display text-xl font-bold">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-16 text-center">
          <Button size="lg" className="rounded-full bg-electric px-8" data-testid="about-cta" onClick={() => (window.location = "/virtual-try-on")}>
            <Sparkles size={16} className="mr-2" /> Experience the virtual mirror <ArrowRight size={16} className="ml-1" />
          </Button>
        </div>
      </section>
    </div>
  );
}
