import { useState } from "react";
import { Link } from "react-router-dom";
import { api, money2 } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Loader2, BadgeCheck, CalendarDays, Ticket } from "lucide-react";
import { toast } from "sonner";

export default function BookingLookup() {
  const [email, setEmail] = useState("");
  const [bookings, setBookings] = useState(null);
  const [loading, setLoading] = useState(false);

  const lookup = async () => {
    if (!email || !email.includes("@")) return toast.error("Enter the email you booked with");
    setLoading(true);
    try {
      const r = await api.get("/bookings/lookup", { params: { email } });
      setBookings(r.data.bookings);
      if (r.data.count === 0) toast.info("No bookings found for that email yet.");
    } catch {
      toast.error("Lookup failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 min-h-[calc(100vh-4rem)]">
      <p className="label-caps text-xs text-primary flex items-center gap-2"><Ticket className="w-4 h-4" /> My Bookings</p>
      <h1 className="font-display text-3xl sm:text-4xl tracking-tight mt-2">Find your reservation</h1>
      <p className="text-muted-foreground mt-2">Enter the email you booked with to pull up your stays and confirmation codes.</p>

      <div className="mt-6 bg-white border rounded-2xl p-2 flex items-center gap-2 shadow-sm">
        <Input
          data-testid="lookup-email-input"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && lookup()}
          placeholder="you@email.com"
          className="border-0 shadow-none focus-visible:ring-0 h-11"
        />
        <Button data-testid="lookup-button" onClick={lookup} disabled={loading} className="h-11 rounded-xl bg-primary hover:bg-[#C84B3A] gap-2 px-6">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Find
        </Button>
      </div>

      {bookings && (
        <div className="mt-8 space-y-4" data-testid="lookup-results">
          {bookings.length === 0 && <p className="text-muted-foreground">No bookings found. Check the email spelling.</p>}
          {bookings.map((b) => (
            <div key={b.id} data-testid={`lookup-booking-${b.id}`} className="border rounded-2xl p-5 bg-white flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <span className="label-caps text-[11px] text-primary">{b.type === "hotel" ? "Hotel" : "BandbAir Home"}</span>
                <h3 className="font-display text-xl mt-1">{b.title}</h3>
                <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                  <CalendarDays className="w-4 h-4" /> {b.check_in} → {b.check_out} · {b.guests} guests
                </p>
                {b.confirmation_code && (
                  <p className="text-sm font-semibold text-secondary mt-2 flex items-center gap-1">
                    <BadgeCheck className="w-4 h-4" /> Confirmation: {b.confirmation_code}
                  </p>
                )}
              </div>
              <div className="text-right shrink-0">
                <p className="font-display text-xl font-semibold">{money2(b.total)}</p>
                <span className={`text-xs px-2 py-0.5 rounded-full ${b.payment_status === "paid" ? "bg-secondary text-white" : "bg-muted text-muted-foreground"}`}>
                  {b.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {!bookings && (
        <p className="mt-8 text-sm text-muted-foreground">
          Looking to book? <Link to="/search" className="text-primary font-semibold">Search live hotels</Link> or <Link to="/" className="text-primary font-semibold">explore stays</Link>.
        </p>
      )}
    </div>
  );
}
