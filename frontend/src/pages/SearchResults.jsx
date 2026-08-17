import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, money } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Star, Search, TrendingUp, Loader2, ShieldCheck, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

const fmt = (d) => d.toISOString().slice(0, 10);
const inDays = (n) => fmt(new Date(Date.now() + n * 864e5));

const CITY_COUNTRY = {
  paris: "FR", london: "GB", "new york": "US", "new york city": "US", "los angeles": "US", "las vegas": "US",
  miami: "US", "san francisco": "US", chicago: "US", boston: "US", orlando: "US", seattle: "US",
  rome: "IT", milan: "IT", venice: "IT", florence: "IT", madrid: "ES", barcelona: "ES", lisbon: "PT", porto: "PT",
  amsterdam: "NL", berlin: "DE", munich: "DE", vienna: "AT", zurich: "CH", geneva: "CH", prague: "CZ",
  budapest: "HU", athens: "GR", dublin: "IE", brussels: "BE", copenhagen: "DK", stockholm: "SE", oslo: "NO",
  tokyo: "JP", osaka: "JP", kyoto: "JP", seoul: "KR", bangkok: "TH", singapore: "SG", "hong kong": "HK",
  dubai: "AE", "abu dhabi": "AE", istanbul: "TR", "kuala lumpur": "MY",
  sydney: "AU", melbourne: "AU", toronto: "CA", vancouver: "CA", "mexico city": "MX", cancun: "MX",
  "rio de janeiro": "BR", "sao paulo": "BR", bali: "ID", denpasar: "ID",
};

export default function SearchResults() {
  const [params] = useSearchParams();
  const [city, setCity] = useState(params.get("city") || "Paris");
  const [country, setCountry] = useState(params.get("country") || "FR");
  const [checkin, setCheckin] = useState(inDays(21));
  const [checkout, setCheckout] = useState(inDays(24));
  const [guests, setGuests] = useState(2);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nights, setNights] = useState(3);

  const [sel, setSel] = useState(null);
  const [g, setG] = useState({ first: "", last: "", email: "" });
  const [booking, setBooking] = useState(false);

  const search = () => {
    setLoading(true);
    api
      .get("/hotels/live-search", { params: { city, country, checkin, checkout, adults: guests } })
      .then((r) => {
        setResults(r.data.results);
        setNights(r.data.nights);
        if (r.data.results.length === 0) toast.info("No live rooms for those dates — try another city/country code.");
      })
      .catch(() => toast.error("Live search failed. Try again."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    search();
  }, []); // eslint-disable-line

  const confirmBooking = async () => {
    if (!g.first || !g.last || !g.email) return toast.error("Please add guest name and email");
    setBooking(true);
    try {
      const r = await api.post("/hotels/reserve", {
        offer_id: sel.offer_id,
        hotel_id: sel.hotel_id,
        hotel_name: sel.name,
        hotel_image: sel.image,
        check_in: checkin,
        check_out: checkout,
        adults: guests,
        guest_first: g.first,
        guest_last: g.last,
        guest_email: g.email,
        origin_url: window.location.origin,
      });
      window.location.href = r.data.checkout_url;
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Could not start booking. Try again.");
      setBooking(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <p className="label-caps text-xs text-primary flex items-center gap-2">
        <BadgeCheck className="w-4 h-4" /> Live hotel inventory · Real bookings
      </p>
      <h1 className="font-display text-3xl sm:text-4xl tracking-tight mt-2">Book real rooms, keep the margin</h1>

      {/* Search bar */}
      <div className="mt-6 bg-white border rounded-2xl p-3 grid grid-cols-2 md:grid-cols-6 gap-3 shadow-sm">
        <div className="col-span-2 md:col-span-2">
          <Label className="text-[11px] label-caps">City</Label>
          <Input data-testid="hotel-city-input" value={city} onChange={(e) => { const v = e.target.value; setCity(v); const cc = CITY_COUNTRY[v.trim().toLowerCase()]; if (cc) setCountry(cc); }} className="mt-1 h-11" />
        </div>
        <div>
          <Label className="text-[11px] label-caps">Country</Label>
          <Input data-testid="hotel-country-input" value={country} onChange={(e) => setCountry(e.target.value.toUpperCase())} maxLength={2} className="mt-1 h-11 uppercase" />
        </div>
        <div>
          <Label className="text-[11px] label-caps">Check-in</Label>
          <Input data-testid="hotel-checkin-input" type="date" value={checkin} onChange={(e) => setCheckin(e.target.value)} className="mt-1 h-11" />
        </div>
        <div>
          <Label className="text-[11px] label-caps">Check-out</Label>
          <Input data-testid="hotel-checkout-input" type="date" value={checkout} onChange={(e) => setCheckout(e.target.value)} className="mt-1 h-11" />
        </div>
        <div className="flex items-end">
          <Button data-testid="hotel-search-button" onClick={search} className="w-full h-11 rounded-xl bg-primary hover:bg-[#C84B3A] gap-2">
            <Search className="w-4 h-4" /> Search
          </Button>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading && <p className="text-muted-foreground col-span-full">Searching live rates…</p>}
        {!loading &&
          results.map((h, i) => (
            <motion.div
              key={h.id + i}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: (i % 6) * 0.05 }}
              data-testid={`hotel-card-${h.id}`}
              className="bg-white border rounded-2xl overflow-hidden flex flex-col hover:shadow-lg transition-shadow"
            >
              <div className="aspect-[4/3] bg-muted">
                {h.image ? <img src={h.image} alt={h.name} className="w-full h-full object-cover" /> : null}
              </div>
              <div className="p-5 flex flex-col flex-1">
                <div className="flex items-center gap-1 text-primary">
                  {Array.from({ length: Math.round(h.stars) }).map((_, k) => (
                    <Star key={k} className="w-3.5 h-3.5 fill-primary" />
                  ))}
                </div>
                <h3 className="font-display text-lg mt-1 leading-snug">{h.name}</h3>
                <p className="text-xs text-muted-foreground mt-1">{h.city} · {h.room}</p>
                {h.rating > 0 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    <span className="bg-secondary text-white px-2 py-0.5 rounded-md font-semibold">{h.rating}</span> · {h.reviews} reviews
                  </p>
                )}
                <p className="text-xs text-secondary font-semibold mt-3 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" /> You earn {money(h.you_earn)} on this booking
                </p>
                <div className="mt-auto pt-4 flex items-end justify-between">
                  <div>
                    <p className="font-display text-2xl font-semibold">{money(h.price)}</p>
                    <p className="text-xs text-muted-foreground">total · {h.nights} nights</p>
                  </div>
                  <Button
                    data-testid={`book-now-${h.id}`}
                    onClick={() => { setSel(h); }}
                    className="rounded-full bg-primary hover:bg-[#C84B3A]"
                  >
                    Book now
                  </Button>
                </div>
              </div>
            </motion.div>
          ))}
      </div>

      {/* Booking dialog */}
      <Dialog open={!!sel} onOpenChange={(o) => { if (!o) setSel(null); }}>
        <DialogContent className="sm:max-w-md" data-testid="hotel-booking-dialog">
          {sel && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-2xl">{sel.name}</DialogTitle>
                <DialogDescription>
                  {checkin} → {checkout} · {guests} guests · {sel.room}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs label-caps">First name</Label>
                    <Input data-testid="guest-first" value={g.first} onChange={(e) => setG({ ...g, first: e.target.value })} className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-xs label-caps">Last name</Label>
                    <Input data-testid="guest-last" value={g.last} onChange={(e) => setG({ ...g, last: e.target.value })} className="mt-1" />
                  </div>
                </div>
                <div>
                  <Label className="text-xs label-caps">Email</Label>
                  <Input data-testid="guest-email" type="email" value={g.email} onChange={(e) => setG({ ...g, email: e.target.value })} className="mt-1" />
                </div>
                <div className="flex justify-between items-center border-t pt-3 mt-2">
                  <span className="text-muted-foreground text-sm">Total</span>
                  <span className="font-display text-2xl font-semibold">{money(sel.price)}</span>
                </div>
                <Button data-testid="confirm-booking-button" onClick={confirmBooking} disabled={booking} className="w-full h-12 rounded-full bg-primary hover:bg-[#C84B3A] text-base">
                  {booking ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirm & Pay"}
                </Button>
                <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="w-3.5 h-3.5 text-secondary" /> Live booking · secure Stripe checkout
                </p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
