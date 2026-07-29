import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { CheckCircle2, Loader2 } from "lucide-react";

export default function BookingSuccessPage() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const [status, setStatus] = useState({ payment_status: "pending" });
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (!sessionId || attempts >= 10) return;
    const t = setTimeout(async () => {
      try {
        const r = await api.get(`/payments/status/${sessionId}`);
        setStatus(r.data);
        if (r.data.payment_status !== "paid") setAttempts((a) => a + 1);
      } catch {
        setAttempts((a) => a + 1);
      }
    }, 2000);
    return () => clearTimeout(t);
  }, [sessionId, attempts]);

  const paid = status.payment_status === "paid";

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center px-6" data-testid="booking-success-page">
      <div className="max-w-lg text-center">
        {paid ? <CheckCircle2 size={56} strokeWidth={1.25} className="mx-auto text-brand-terracotta" /> : <Loader2 size={56} strokeWidth={1.25} className="mx-auto animate-spin text-brand-charcoal/50" />}
        <div className="eyebrow mt-8">{paid ? "Confirmed" : "Processing…"}</div>
        <h1 className="font-display text-4xl md:text-5xl mt-3">
          {paid ? "Your stay is locked in." : "Confirming your payment…"}
        </h1>
        <p className="mt-4 text-brand-charcoal/70">
          {paid ? "A confirmation is on its way. You can view booking details in your account." : "Sit tight — this usually takes a few seconds."}
        </p>
        {paid && (
          <div className="mt-10 flex justify-center gap-3">
            <Link to="/bookings" className="inline-block h-12 leading-[3rem] px-6 bg-brand-charcoal text-white uppercase tracking-[0.18em] text-[12px] hover:bg-brand-terracotta transition-colors duration-300" data-testid="view-bookings-btn">
              My Bookings
            </Link>
            <Link to="/stays" className="inline-block h-12 leading-[3rem] px-6 border border-brand-charcoal uppercase tracking-[0.18em] text-[12px] hover:bg-brand-sand transition-colors duration-300" data-testid="continue-browsing-btn">
              Continue browsing
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
