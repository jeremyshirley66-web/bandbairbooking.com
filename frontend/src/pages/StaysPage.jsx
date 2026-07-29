import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Search, Star, SlidersHorizontal } from "lucide-react";

export default function StaysPage() {
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState(params.get("q") || "");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const p = {};
    if (params.get("q")) p.q = params.get("q");
    if (params.get("guests")) p.guests = params.get("guests");
    api.get("/properties", { params: p }).then((r) => setItems(r.data)).finally(() => setLoading(false));
  }, [params]);

  const submit = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(params);
    if (q) next.set("q", q); else next.delete("q");
    setParams(next);
  };

  return (
    <div className="mx-auto max-w-7xl px-6 lg:px-10 py-16" data-testid="stays-page">
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 mb-12">
        <div>
          <div className="eyebrow">Directory</div>
          <h1 className="font-display text-4xl md:text-5xl mt-3">The Stays.</h1>
          <p className="text-brand-charcoal/70 mt-3 max-w-md">Vetted properties across 78 countries — booked directly, no middlemen fees.</p>
        </div>
        <form onSubmit={submit} className="flex items-center border border-brand-charcoal/20 bg-white w-full md:w-96" data-testid="stays-search-form">
          <Search size={16} className="ml-4 text-brand-charcoal/60" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search destination, name…"
            className="border-0 shadow-none focus-visible:ring-0 h-12" data-testid="stays-search-input" />
          <button type="submit" className="bg-brand-charcoal text-white px-5 h-12 uppercase tracking-[0.18em] text-[11px]" data-testid="stays-search-btn">Go</button>
        </form>
      </div>

      {loading ? (
        <div className="text-center py-24 text-brand-charcoal/60">Loading stays…</div>
      ) : items.length === 0 ? (
        <div className="text-center py-24 text-brand-charcoal/60">No matching stays. Try a different destination.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {items.map((p, i) => (
            <Link key={p.id} to={`/property/${p.id}`} className="block hover-lift" data-testid={`stay-card-${i}`}>
              <div className="aspect-[4/5] overflow-hidden bg-brand-sand">
                <img src={p.hero_image} alt={p.title} className="w-full h-full object-cover transition-transform duration-700 hover:scale-105" />
              </div>
              <div className="mt-4">
                {p.tag && <div className="eyebrow text-brand-terracotta">{p.tag}</div>}
                <div className="mt-1 font-display text-xl">{p.title}</div>
                <div className="text-sm text-brand-charcoal/60 mt-1">{p.location}, {p.country}</div>
                <div className="mt-3 flex justify-between text-sm">
                  <span>${p.price_per_night.toFixed(0)}<span className="text-brand-charcoal/60"> / night</span></span>
                  <span className="flex items-center gap-1"><Star size={12} fill="currentColor" /> {p.rating}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
