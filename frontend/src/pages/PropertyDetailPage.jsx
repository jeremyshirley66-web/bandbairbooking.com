import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Star, MapPin, Bed, Bath, Users, Check } from "lucide-react";

export default function PropertyDetailPage() {
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(2);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get(`/properties/${id}`).then((r) => setP(r.data));
  }, [id]);

  useEffect(() => {
    if (user) { setGuestName(user.name); setGuestEmail(user.email); }
  }, [user]);

  if (!p) return <div className="mx-auto max-w-7xl px-6 py-24 text-center text-brand-charcoal/60">Loading…</div>;

  const nights = checkIn && checkOut ? Math.max(1, (new Date(checkOut) - new Date(checkIn)) / 86400000) : 0;
  const total = nights * p.price_per_night;

  const book = async () => {
    if (!checkIn || !checkOut || !guestName || !guestEmail) {
      toast.error("Please complete all booking fields");
      return;
    }
    if (new Date(checkOut) <= new Date(checkIn)) {
      toast.error("Check-out must be after check-in");
      return;
    }
    setLoading(true);
    try {
      const r = await api.post("/bookings/checkout", {
        property_id: p.id,
        guest_name: guestName,
        guest_email: guestEmail,
        check_in: checkIn,
        check_out: checkOut,
        guests,
        origin_url: window.location.origin,
      });
      window.location.href = r.data.checkout_url;
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Could not create booking");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-6 lg:px-10 py-12" data-testid="property-detail-page">
      <div className="mb-6">
        <div className="eyebrow text-brand-terracotta">{p.tag || "Editorial Stay"}</div>
        <h1 className="font-display text-3xl md:text-5xl mt-2">{p.title}</h1>
        <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-brand-charcoal/70">
          <span className="flex items-center gap-1"><Star size={14} fill="currentColor" /> {p.rating} · {p.reviews_count} reviews</span>
          <span className="flex items-center gap-1"><MapPin size={14} /> {p.location}, {p.country}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-12">
        <div className="aspect-[4/3] overflow-hidden bg-brand-sand">
          <img src={p.hero_image} alt={p.title} className="w-full h-full object-cover" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          {(p.images.slice(1, 5).length ? p.images.slice(1, 5) : [p.hero_image, p.hero_image, p.hero_image, p.hero_image]).map((src, i) => (
            <div key={i} className="aspect-square overflow-hidden bg-brand-sand">
              <img src={src} alt={`${p.title} ${i}`} className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-16">
        <div>
          <div className="flex items-center gap-8 text-sm border-y border-brand-charcoal/10 py-5">
            <span className="flex items-center gap-2"><Bed size={16} strokeWidth={1.5} /> {p.bedrooms} bedrooms</span>
            <span className="flex items-center gap-2"><Bath size={16} strokeWidth={1.5} /> {p.bathrooms} baths</span>
            <span className="flex items-center gap-2"><Users size={16} strokeWidth={1.5} /> Sleeps {p.max_guests}</span>
          </div>
          <div className="mt-8">
            <div className="eyebrow">The Story</div>
            <p className="mt-4 text-lg leading-relaxed text-brand-charcoal/80 font-display italic">{p.description}</p>
          </div>
          <div className="mt-10">
            <div className="eyebrow">Amenities</div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {p.amenities.map((a) => (
                <div key={a} className="flex items-center gap-2 text-sm"><Check size={14} className="text-brand-terracotta" /> {a}</div>
              ))}
            </div>
          </div>
        </div>

        {/* BOOKING WIDGET */}
        <aside className="lg:sticky lg:top-28 h-fit border border-brand-charcoal/15 bg-white p-8" data-testid="booking-widget">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="font-display text-3xl">${p.price_per_night.toFixed(0)}</span>
              <span className="text-sm text-brand-charcoal/60"> / night</span>
            </div>
            <span className="flex items-center gap-1 text-sm"><Star size={12} fill="currentColor" /> {p.rating}</span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div>
              <Label className="eyebrow text-[10px]">Check-in</Label>
              <Input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="mt-2 rounded-none h-11" data-testid="checkin-input" />
            </div>
            <div>
              <Label className="eyebrow text-[10px]">Check-out</Label>
              <Input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="mt-2 rounded-none h-11" data-testid="checkout-input" />
            </div>
            <div className="col-span-2">
              <Label className="eyebrow text-[10px]">Guests</Label>
              <Input type="number" min={1} max={p.max_guests} value={guests} onChange={(e) => setGuests(+e.target.value)} className="mt-2 rounded-none h-11" data-testid="guests-input" />
            </div>
            <div className="col-span-2">
              <Label className="eyebrow text-[10px]">Full name</Label>
              <Input value={guestName} onChange={(e) => setGuestName(e.target.value)} className="mt-2 rounded-none h-11" data-testid="guest-name-input" />
            </div>
            <div className="col-span-2">
              <Label className="eyebrow text-[10px]">Email</Label>
              <Input type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} className="mt-2 rounded-none h-11" data-testid="guest-email-input" />
            </div>
          </div>

          {nights > 0 && (
            <div className="mt-6 border-t border-brand-charcoal/10 pt-4 space-y-2 text-sm">
              <div className="flex justify-between"><span>${p.price_per_night.toFixed(0)} × {nights} nights</span><span>${total.toFixed(0)}</span></div>
              <div className="flex justify-between font-display text-lg pt-3 border-t border-brand-charcoal/10"><span>Total</span><span>${total.toFixed(0)}</span></div>
            </div>
          )}

          <Button onClick={book} disabled={loading} className="w-full mt-6 h-12 rounded-none bg-brand-charcoal hover:bg-brand-terracotta text-white uppercase tracking-[0.18em] text-[12px] transition-colors duration-300" data-testid="reserve-btn">
            {loading ? "Redirecting…" : "Reserve & pay"}
          </Button>
          <div className="text-[11px] text-center mt-3 text-brand-charcoal/60 uppercase tracking-[0.15em]">Secured by Stripe</div>
        </aside>
      </div>
    </div>
  );
}
