import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, money, money2 } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Star, MapPin, Users, BedDouble, Bath, Check, Loader2, ShieldCheck, CalendarCheck } from "lucide-react";
import { toast } from "sonner";

const fmt = (d) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
const parseD = (s) => new Date(s + "T00:00:00");

export default function ListingDetail() {
  const { id } = useParams();
  const [listing, setListing] = useState(null);
  const [range, setRange] = useState(undefined);
  const [guests, setGuests] = useState(2);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [paying, setPaying] = useState(false);
  const [disabledRanges, setDisabledRanges] = useState([]);
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    api.get(`/listings/${id}`).then((r) => setListing(r.data));
    api.get(`/listings/${id}/availability`).then((r) => {
      const all = [...(r.data.booked || []), ...(r.data.blocked || [])];
      const ranges = all
        .map((x) => {
          const from = parseD(x.from);
          const to = parseD(x.to);
          to.setDate(to.getDate() - 1); // checkout day stays bookable
          return { from, to: to < from ? from : to };
        });
      setDisabledRanges(ranges);
      setSynced(!!r.data.synced_at || (r.data.blocked || []).length > 0);
    });
  }, [id]);

  if (!listing) return <div className="max-w-7xl mx-auto px-8 py-20 text-muted-foreground">Loading stay…</div>;

  const nights = range?.from && range?.to ? Math.max(1, Math.round((range.to - range.from) / 864e5)) : 0;
  const subtotal = listing.price_per_night * nights;
  const service = subtotal * 0.12;
  const total = subtotal + (nights ? listing.cleaning_fee : 0) + service;

  const disabled = [{ before: new Date(new Date().setHours(0, 0, 0, 0)) }, ...disabledRanges];

  const book = async () => {
    if (!range?.from || !range?.to || nights < 1) return toast.error("Pick your check-in and check-out dates");
    if (!name || !email) return toast.error("Please add your name and email");
    setPaying(true);
    try {
      const b = await api.post("/bookings", {
        listing_id: listing.id,
        check_in: fmt(range.from),
        check_out: fmt(range.to),
        guests,
        nights,
        guest_name: name,
        guest_email: email,
      });
      const c = await api.post("/payments/checkout", { booking_id: b.data.id, origin_url: window.location.origin });
      window.location.href = c.data.checkout_url;
    } catch (e) {
      const msg = e?.response?.status === 409 ? e.response.data.detail : "Could not start checkout. Try again.";
      toast.error(msg);
      setPaying(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
      <p className="label-caps text-xs text-primary">{listing.property_type}</p>
      <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl tracking-tight mt-2">{listing.title}</h1>
      <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-muted-foreground">
        <span className="flex items-center gap-1 text-foreground font-semibold"><Star className="w-4 h-4 fill-primary text-primary" /> {listing.rating}</span>
        <span>· {listing.reviews} reviews</span>
        <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {listing.location}</span>
      </div>

      <div className="mt-6 rounded-3xl overflow-hidden aspect-[16/9] bg-muted">
        <img src={listing.image} alt={listing.title} className="w-full h-full object-cover" />
      </div>

      <div className="grid lg:grid-cols-3 gap-10 mt-10">
        <div className="lg:col-span-2">
          <div className="flex flex-wrap gap-6 pb-6 border-b">
            <span className="flex items-center gap-2"><Users className="w-5 h-5 text-primary" /> {listing.max_guests} guests</span>
            <span className="flex items-center gap-2"><BedDouble className="w-5 h-5 text-primary" /> {listing.bedrooms} bedrooms</span>
            <span className="flex items-center gap-2"><Bath className="w-5 h-5 text-primary" /> {listing.bathrooms} baths</span>
          </div>
          <p className="mt-6 leading-relaxed text-[15px]">{listing.description}</p>
          <h3 className="font-display text-2xl mt-8 mb-4">What this place offers</h3>
          <div className="grid grid-cols-2 gap-3">
            {listing.amenities.map((a) => (
              <div key={a} className="flex items-center gap-2 text-sm">
                <Check className="w-4 h-4 text-secondary" /> {a}
              </div>
            ))}
          </div>
        </div>

        {/* Booking card */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 border rounded-3xl p-6 shadow-xl bg-white" data-testid="booking-card">
            <p className="mb-1">
              <span className="font-display text-3xl font-semibold">{money(listing.price_per_night)}</span>
              <span className="text-muted-foreground"> / night</span>
            </p>
            {synced && (
              <p className="flex items-center gap-1.5 text-xs text-secondary font-semibold mb-3" data-testid="calendar-synced-badge">
                <CalendarCheck className="w-3.5 h-3.5" /> Live calendar synced · booked dates blocked
              </p>
            )}

            <div className="rounded-2xl border overflow-hidden flex justify-center" data-testid="availability-calendar">
              <Calendar mode="range" selected={range} onSelect={setRange} disabled={disabled} numberOfMonths={1} />
            </div>

            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <Label className="text-xs label-caps">Dates</Label>
                <div className="mt-1 h-10 px-3 rounded-md border text-sm flex items-center text-muted-foreground" data-testid="selected-dates">
                  {range?.from ? fmt(range.from) : "Check-in"} → {range?.to ? fmt(range.to) : "Check-out"}
                </div>
              </div>
              <div>
                <Label className="text-xs label-caps">Guests</Label>
                <Input data-testid="booking-guests" type="number" min={1} max={listing.max_guests} value={guests} onChange={(e) => setGuests(+e.target.value)} className="mt-1" />
              </div>
            </div>
            <Input data-testid="booking-name" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="mt-3" />
            <Input data-testid="booking-email" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-3" />

            {nights > 0 && (
              <div className="mt-5 space-y-2 text-sm border-t pt-4">
                <div className="flex justify-between"><span className="text-muted-foreground">{money(listing.price_per_night)} × {nights} nights</span><span>{money2(subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Cleaning fee</span><span>{money2(listing.cleaning_fee)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Service fee</span><span>{money2(service)}</span></div>
                <div className="flex justify-between font-display text-lg font-semibold border-t pt-3 mt-2"><span>Total</span><span data-testid="booking-total">{money2(total)}</span></div>
              </div>
            )}

            <Button data-testid="booking-reserve-button" onClick={book} disabled={paying} className="w-full mt-5 h-12 rounded-full bg-primary hover:bg-[#C84B3A] text-base">
              {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : "Reserve & Pay"}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground mt-3">
              <ShieldCheck className="w-3.5 h-3.5 text-secondary" /> Secure checkout via Stripe
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
