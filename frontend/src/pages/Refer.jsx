import { useState } from "react";
import { api, money2 } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Gift, Copy, Check, Loader2, Users } from "lucide-react";
import { toast } from "sonner";

export default function Refer() {
  const [email, setEmail] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const generate = async () => {
    if (!email.includes("@")) return toast.error("Enter your email to get your link");
    setLoading(true);
    try {
      const r = await api.post("/referral/generate", { email });
      setData(r.data);
    } catch {
      toast.error("Could not create your link. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const link = data ? `${window.location.origin}/?ref=${data.code}` : "";
  const copy = () => {
    navigator.clipboard.writeText(link);
    setCopied(true);
    toast.success("Referral link copied");
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="bg-[#0A0A0A] text-white min-h-[calc(100vh-4rem)] grain">
      <div className="relative max-w-2xl mx-auto px-5 sm:px-8 py-16">
        <p className="label-caps text-xs text-primary flex items-center gap-2"><Gift className="w-4 h-4" /> Refer & Earn</p>
        <h1 className="font-dash font-black text-3xl sm:text-5xl mt-3">Give $10, earn $25.</h1>
        <p className="text-white/60 mt-3">Share your link — friends get 10% off their first stay, and you earn $25 for every friend who books.</p>

        <div className="mt-8 bg-[#121212] border border-white/10 rounded-3xl p-6 sm:p-8">
          {!data ? (
            <div className="flex flex-col sm:flex-row gap-3">
              <Input data-testid="refer-email-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" className="bg-white/5 border-white/20 text-white placeholder:text-white/30 h-12" />
              <Button data-testid="refer-generate-button" onClick={generate} disabled={loading} className="h-12 rounded-full bg-primary hover:bg-[#C84B3A] px-6">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Get my link"}
              </Button>
            </div>
          ) : (
            <div data-testid="refer-result">
              <p className="text-xs label-caps text-white/50">Your referral link</p>
              <div className="flex gap-2 mt-2">
                <Input readOnly value={link} className="bg-white/5 border-white/20 text-white h-12" />
                <Button data-testid="refer-copy-button" onClick={copy} className="h-12 rounded-full bg-secondary hover:bg-secondary/90 px-5 gap-2">
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} Copy
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div className="bg-white/5 rounded-2xl p-5">
                  <Users className="w-5 h-5 text-primary" />
                  <p className="font-dash font-black text-3xl mt-3">{data.referred_count}</p>
                  <p className="text-white/50 text-sm">friends booked</p>
                </div>
                <div className="bg-white/5 rounded-2xl p-5">
                  <Gift className="w-5 h-5 text-secondary" />
                  <p className="font-dash font-black text-3xl mt-3">{money2(data.earned)}</p>
                  <p className="text-white/50 text-sm">earned so far</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
