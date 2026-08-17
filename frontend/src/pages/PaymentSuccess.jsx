import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

export default function PaymentSuccess() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState("checking");
  const sessionId = params.get("session_id");

  useEffect(() => {
    if (!sessionId) return setStatus("error");
    let tries = 0;
    const poll = async () => {
      try {
        const r = await api.get(`/payments/status/${sessionId}`);
        if (r.data.payment_status === "paid") {
        const ref = localStorage.getItem("bnd_ref");
        if (ref) { api.post(`/referral/${ref}/complete`).catch(() => {}); localStorage.removeItem("bnd_ref"); }
        return setStatus("paid");
      }
        if (["expired", "failed"].includes(r.data.payment_status)) return setStatus("error");
      } catch {}
      if (tries++ < 8) setTimeout(poll, 1800);
      else setStatus("timeout");
    };
    poll();
  }, [sessionId]);

  return (
    <div className="min-h-[calc(100vh-4rem)] grid place-items-center px-6">
      <div className="text-center max-w-md" data-testid="payment-success-page">
        {status === "checking" && <Loader2 className="w-14 h-14 text-primary animate-spin mx-auto" />}
        {status === "paid" && <CheckCircle2 className="w-16 h-16 text-secondary mx-auto" />}
        {["error", "timeout"].includes(status) && <XCircle className="w-16 h-16 text-destructive mx-auto" />}

        <h1 className="font-display text-3xl mt-6">
          {status === "checking" && "Confirming your payment…"}
          {status === "paid" && "Booking confirmed!"}
          {status === "timeout" && "Still processing"}
          {status === "error" && "Payment issue"}
        </h1>
        <p className="text-muted-foreground mt-3">
          {status === "paid" && "Your stay is booked and your host has been notified. Adventure awaits ✦"}
          {status === "checking" && "Hang tight, this only takes a moment."}
          {status === "timeout" && "Your payment is taking a little longer. Check your dashboard shortly."}
          {status === "error" && "We couldn't confirm this payment. No charge was completed."}
        </p>
        <div className="flex gap-3 justify-center mt-8">
          <Link to="/"><Button variant="outline" className="rounded-full">Back home</Button></Link>
          <Link to="/dashboard"><Button className="rounded-full bg-primary hover:bg-[#C84B3A]">View SmartMoney</Button></Link>
        </div>
      </div>
    </div>
  );
}
