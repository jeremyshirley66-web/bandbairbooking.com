import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import ListingCard from "@/components/ListingCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, MapPin, Sparkles, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

const HERO = "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?crop=entropy&cs=srgb&fm=jpg&q=85&w=1920";
const TYPES = ["All", "Apartment", "Villa", "Cabin", "House"];

export default function Home() {
  const [listings, setListings] = useState([]);
  const [filter, setFilter] = useState("All");
  const [city, setCity] = useState("");
  const nav = useNavigate();

  useEffect(() => {
    api.get("/listings", { params: filter === "All" ? {} : { property_type: filter } }).then((r) => setListings(r.data));
  }, [filter]);

  const spans = ["md:col-span-7", "md:col-span-5", "md:col-span-5", "md:col-span-7", "md:col-span-6", "md:col-span-6"];

  return (
    <div>
      {/* Hero */}
      <section className="relative grain overflow-hidden">
        <div className="absolute inset-0">
          <img src={HERO} alt="Luxury resort" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/20" />
        </div>
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-24 sm:py-36">
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="label-caps text-xs text-primary flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> AI Autopilot Booking Engine
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="font-display font-light text-white text-4xl sm:text-5xl lg:text-6xl leading-[1.05] tracking-tight mt-4 max-w-3xl"
          >
            Stay somewhere <span className="italic">extraordinary.</span> Earn while you sleep.
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="text-white/70 text-base sm:text-lg mt-5 max-w-xl leading-relaxed">
            Search millions of hotels, book handpicked BandbAir homes, and let AI turn every trip into smart money.
          </motion.p>

          {/* Search bar */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-8 bg-white rounded-2xl p-2 flex flex-col sm:flex-row items-stretch gap-2 max-w-2xl shadow-2xl"
          >
            <div className="flex items-center gap-2 flex-1 px-3">
              <MapPin className="w-5 h-5 text-primary shrink-0" />
              <Input
                data-testid="hero-search-input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && nav(`/search?city=${encodeURIComponent(city || "Paris")}`)}
                placeholder="Where do you want to go?"
                className="border-0 shadow-none focus-visible:ring-0 text-base h-12 px-0"
              />
            </div>
            <Button
              data-testid="hero-search-button"
              onClick={() => nav(`/search?city=${encodeURIComponent(city || "Paris")}`)}
              className="h-12 rounded-xl bg-primary hover:bg-[#C84B3A] text-white px-8 gap-2 text-base"
            >
              <Search className="w-4 h-4" /> Search Hotels
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Listings */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="label-caps text-xs text-primary">Handpicked homes</p>
            <h2 className="font-display text-3xl sm:text-4xl tracking-tight mt-2">Featured BandbAir stays</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <button
                key={t}
                data-testid={`filter-${t.toLowerCase()}`}
                onClick={() => setFilter(t)}
                className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
                  filter === t ? "bg-[#0F1115] text-white border-[#0F1115]" : "border-black/10 hover:border-black/40"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {listings.map((l, i) => (
            <ListingCard key={l.id} listing={l} index={i} className={spans[i % spans.length]} />
          ))}
        </div>
        {listings.length === 0 && <p className="text-muted-foreground text-center py-12">No stays match this filter yet.</p>}
      </section>

      {/* SmartMoney CTA */}
      <section className="bg-[#0A0A0A] text-white grain relative overflow-hidden">
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-28 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <p className="label-caps text-xs text-primary">SmartMoney Generator</p>
            <h2 className="font-dash font-black text-3xl sm:text-5xl leading-tight mt-3">Every booking is a payday.</h2>
            <p className="text-white/60 mt-5 leading-relaxed max-w-md">
              List your own homes with AI-written descriptions and dynamic pricing, plus earn affiliate commission on every hotel your guests book. Track it all in one dashboard.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Button data-testid="cta-host-button" onClick={() => nav("/host")} className="rounded-full bg-primary hover:bg-[#C84B3A] px-6 gap-2">
                List with AI <ArrowRight className="w-4 h-4" />
              </Button>
              <Button data-testid="cta-dashboard-button" onClick={() => nav("/dashboard")} variant="outline" className="rounded-full border-white/20 bg-transparent text-white hover:bg-white/10 px-6">
                View SmartMoney
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { k: "AI", v: "Autopilot listings" },
              { k: "6%", v: "Avg. affiliate payout" },
              { k: "0", v: "Setup fees" },
              { k: "24/7", v: "Ava concierge" },
            ].map((s) => (
              <div key={s.v} className="bg-[#121212] border border-white/10 rounded-2xl p-6">
                <p className="font-dash font-black text-4xl text-primary">{s.k}</p>
                <p className="text-white/60 text-sm mt-2">{s.v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
