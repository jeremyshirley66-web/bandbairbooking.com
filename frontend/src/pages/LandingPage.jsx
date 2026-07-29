import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import { Search, MapPin, Users, Calendar, ArrowUpRight, Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LandingPage() {
  const [featured, setFeatured] = useState([]);
  const [q, setQ] = useState("");
  const [guests, setGuests] = useState(2);
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/properties", { params: { featured: true } })
      .then((r) => setFeatured(r.data.slice(0, 4)));
  }, []);

  const search = (e) => {
    e?.preventDefault();
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (guests) p.set("guests", guests);
    navigate(`/stays?${p.toString()}`);
  };

  return (
    <div data-testid="landing-page">
      {/* HERO */}
      <section className="relative min-h-[92vh] overflow-hidden">
        <img
          src="https://images.pexels.com/photos/35043038/pexels-photo-35043038.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
          alt="Cliffside villa"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/25 to-black/60" />
        <div className="relative mx-auto max-w-7xl px-6 lg:px-10 pt-24 md:pt-32 pb-16 text-white">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <div className="eyebrow text-white/80" data-testid="hero-eyebrow">Autopilot Booking Engine · v1</div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-7xl leading-[1.05] font-medium mt-6 max-w-4xl">
              Stays worth <em className="italic text-brand-terracotta">arriving to.</em><br/>
              Journeys booked while you sleep.
            </h1>
            <p className="mt-8 max-w-xl text-base md:text-lg text-white/85 leading-relaxed">
              Curated vacation rentals, white-label flights, hotels & cars — orchestrated by an AI concierge that never clocks out.
            </p>
          </motion.div>

          {/* Search bar */}
          <motion.form
            onSubmit={search}
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
            className="mt-14 bg-brand-bone text-brand-charcoal grid grid-cols-1 md:grid-cols-[1.5fr_1fr_1fr_auto] gap-0 shadow-xl max-w-4xl"
            data-testid="hero-search-form"
          >
            <div className="flex items-center gap-3 px-5 py-5 border-b md:border-b-0 md:border-r border-brand-charcoal/10">
              <MapPin size={18} strokeWidth={1.5} className="text-brand-terracotta" />
              <Input
                value={q} onChange={(e) => setQ(e.target.value)}
                placeholder="Bali, Kyoto, Palm Springs…"
                className="border-0 shadow-none focus-visible:ring-0 px-0 text-[15px] placeholder:text-brand-charcoal/50"
                data-testid="hero-search-destination"
              />
            </div>
            <div className="flex items-center gap-3 px-5 py-5 border-b md:border-b-0 md:border-r border-brand-charcoal/10">
              <Calendar size={18} strokeWidth={1.5} className="text-brand-terracotta" />
              <span className="text-[13px] uppercase tracking-[0.15em] text-brand-charcoal/60">Any dates</span>
            </div>
            <div className="flex items-center gap-3 px-5 py-5 border-b md:border-b-0 md:border-r border-brand-charcoal/10">
              <Users size={18} strokeWidth={1.5} className="text-brand-terracotta" />
              <Input
                type="number" min={1} value={guests} onChange={(e) => setGuests(+e.target.value)}
                className="border-0 shadow-none focus-visible:ring-0 px-0 text-[15px] w-20"
                data-testid="hero-search-guests"
              />
              <span className="text-[13px] text-brand-charcoal/60">guests</span>
            </div>
            <button
              type="submit"
              className="bg-brand-charcoal text-white px-8 py-5 flex items-center justify-center gap-2 hover:bg-brand-terracotta transition-colors duration-300"
              data-testid="hero-search-submit"
            >
              <Search size={18} /> <span className="uppercase tracking-[0.18em] text-[12px]">Search</span>
            </button>
          </motion.form>

          <div className="mt-10 flex flex-wrap items-center gap-6 text-sm text-white/85">
            <div className="flex items-center gap-2"><Sparkles size={16} /> AI Autopilot enabled</div>
            <div className="flex items-center gap-2"><Star size={16} /> 4.94 avg guest rating</div>
            <div className="hidden md:block">·</div>
            <Link to="/travel" className="link-underline" data-testid="hero-travel-link">Compare flights & hotels →</Link>
          </div>
        </div>
      </section>

      {/* MANIFESTO STRIP */}
      <section className="border-y border-brand-charcoal/10 bg-brand-sand/40">
        <div className="mx-auto max-w-7xl px-6 lg:px-10 py-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            ["12,400+", "Handpicked stays"],
            ["78", "Countries covered"],
            ["3.2M", "Flights indexed"],
            ["24/7", "AI concierge"],
          ].map(([n, l]) => (
            <div key={l}>
              <div className="font-display text-3xl md:text-4xl">{n}</div>
              <div className="eyebrow mt-1">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURED */}
      <section className="mx-auto max-w-7xl px-6 lg:px-10 py-24" data-testid="featured-section">
        <div className="flex items-end justify-between mb-12">
          <div>
            <div className="eyebrow">Editorial Selection</div>
            <h2 className="font-display text-3xl md:text-5xl mt-3 max-w-2xl leading-tight">Places we'd fly across the world to sleep in.</h2>
          </div>
          <Link to="/stays" className="hidden md:flex items-center gap-2 link-underline text-sm uppercase tracking-[0.15em]" data-testid="view-all-link">
            View all stays <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {featured.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ duration: 0.6, delay: i * 0.08 }}
            >
              <Link to={`/property/${p.id}`} className="block hover-lift" data-testid={`featured-card-${i}`}>
                <div className="aspect-[3/4] overflow-hidden bg-brand-sand">
                  <img src={p.hero_image} alt={p.title} className="w-full h-full object-cover transition-transform duration-700 hover:scale-105" />
                </div>
                <div className="mt-4">
                  {p.tag && <div className="eyebrow text-brand-terracotta">{p.tag}</div>}
                  <div className="mt-1 font-display text-xl">{p.title}</div>
                  <div className="text-sm text-brand-charcoal/60 mt-1">{p.location}</div>
                  <div className="mt-3 flex justify-between text-sm">
                    <span>${p.price_per_night.toFixed(0)}<span className="text-brand-charcoal/60"> / night</span></span>
                    <span className="flex items-center gap-1"><Star size={12} fill="currentColor" /> {p.rating}</span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* AUTOPILOT CTA */}
      <section className="relative bg-brand-moss text-brand-bone overflow-hidden">
        <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 grid md:grid-cols-2 gap-14 items-center">
          <div>
            <div className="eyebrow text-brand-bone/70">The Autopilot</div>
            <h2 className="font-display text-4xl md:text-5xl leading-tight mt-4">
              Tell it where you dream. It handles the rest.
            </h2>
            <p className="mt-6 text-brand-bone/80 max-w-md leading-relaxed">
              An always-on AI concierge that plans itineraries, compares fares, holds availability, and books at the best moment — turning wanderlust into wire transfers.
            </p>
            <div className="mt-10 flex gap-4">
              <Button asChild className="rounded-none h-12 px-8 bg-brand-terracotta hover:bg-brand-terracotta/90 text-white uppercase tracking-[0.18em] text-[12px]">
                <Link to="/concierge" data-testid="cta-open-concierge">Open Concierge</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-none h-12 px-8 border-brand-bone/40 text-brand-bone hover:bg-brand-bone/10 uppercase tracking-[0.18em] text-[12px]">
                <Link to="/travel" data-testid="cta-open-travel">Travel Search</Link>
              </Button>
            </div>
          </div>
          <div className="relative">
            <div className="aspect-square bg-brand-bone/5 border border-brand-bone/20 p-8">
              <div className="text-xs uppercase tracking-[0.28em] text-brand-bone/60">Sample brief</div>
              <p className="mt-6 font-display text-2xl leading-snug">
                "Two weeks. Kyoto in cherry season. Small ryokan, then a modernist villa in the hills. Business-class flights, sushi-forward itinerary, under $18k total."
              </p>
              <div className="mt-10 border-t border-brand-bone/20 pt-6 text-sm text-brand-bone/70">
                → 3 itineraries built, 2 flights held, 4 stays proposed — in 47 seconds.
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
