import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Link } from "react-router-dom";

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/bookings/my").then((r) => setBookings(r.data)).finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-6 lg:px-10 py-16" data-testid="my-bookings-page">
      <div className="eyebrow">Your Journey</div>
      <h1 className="font-display text-4xl md:text-5xl mt-3">My Bookings</h1>

      {loading ? <div className="mt-12 text-brand-charcoal/60">Loading…</div>
        : bookings.length === 0 ? (
          <div className="mt-12 border border-brand-charcoal/15 p-10 text-center">
            <p className="text-brand-charcoal/70">You don't have any bookings yet.</p>
            <Link to="/stays" className="mt-6 inline-block link-underline uppercase tracking-[0.18em] text-[12px]">Browse stays →</Link>
          </div>
        ) : (
        <div className="mt-10 divide-y divide-brand-charcoal/10 border-y border-brand-charcoal/10">
          {bookings.map((b, i) => (
            <div key={b.id} className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto] items-center gap-6 py-6" data-testid={`booking-row-${i}`}>
              <div>
                <div className="font-display text-xl">{b.property_title}</div>
                <div className="text-sm text-brand-charcoal/60 mt-1">{b.check_in} → {b.check_out} · {b.nights} night(s) · {b.guests} guest(s)</div>
              </div>
              <div className="font-display text-lg">${b.total_amount.toFixed(0)}</div>
              <div>
                <span className={`inline-block px-3 py-1 text-[11px] uppercase tracking-[0.15em] ${b.status === "confirmed" ? "bg-brand-moss text-brand-bone" : b.status === "pending" ? "bg-brand-sand" : "bg-red-100"}`}>{b.status}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
