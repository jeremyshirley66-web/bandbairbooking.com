import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, money, money2 } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Star, MapPin, Users, BedDouble, Bath, Check, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const fmt = (d) => d.toISOString().slice(0, 10);

export default function ListingDetail() {
  const { id } = useParams();
  const [listing, setListing] = useState(null);
  const [nights, setNights] = useState(3);
  const [guests, setGuests] = useState(2);
  const [checkIn, setCheckIn] = useState(fmt(new Date(Date.now() + 3 * 864e5)));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    api.get(`/listings/${id}`).then((r) => setListing(r.data));
  }, [id]);

  if (!listing) return <div className="max-w-7xl mx-auto px-8 py-20 text-muted-foreground">Loading stay…</div>;

  const subtotal = listing.price_per_night * nights;
  const service = subtotal * 0.12;
  const total = subtotal + listing.cleaning_fee + service;

  const book = async () => {
    if (!name || !email) return toast.error("Please add your name and email");
    setPaying(true);
    try {
      const checkOut = fmt(new Date(new Date(checkIn).getTime() + nights * 864e5));
      const b = await api.post("/bookings", {
        listing_id: listing.id,
        check_in: checkIn,
        check_out: checkOut,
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
            <p className="mb-4">
              <span className="font-display text-3xl font-semibold">{money(listing.price_per_night)}</span>
              <span className="text-muted-foreground"> / night</span>
            </p>
            <div className="space-y-3">
              <div>
                <Label className="text-xs label-caps">Check-in</Label>
                <Input data-testid="booking-checkin" type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="mt-1" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs label-caps">Nights</Label>
                  <Input data-testid="booking-nights" type="number" min={1} max={30} value={nights} onChange={(e) => setNights(Math.max(1, +e.target.value))} className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs label-caps">Guests</Label>
                  <Input data-testid="booking-guests" type="number" min={1} max={listing.max_guests} value={guests} onChange={(e) => setGuests(+e.target.value)} className="mt-1" />
                </div>
              </div>
              <Input data-testid="booking-name" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
              <Input data-testid="booking-email" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>

            <div className="mt-5 space-y-2 text-sm border-t pt-4">
              <div className="flex justify-between"><span className="text-muted-foreground">{money(listing.price_per_night)} × {nights} nights</span><span>{money2(subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Cleaning fee</span><span>{money2(listing.cleaning_fee)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Service fee</span><span>{money2(service)}</span></div>
              <div className="flex justify-between font-display text-lg font-semibold border-t pt-3 mt-2"><span>Total</span><span data-testid="booking-total">{money2(total)}</span></div>
            </div>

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
