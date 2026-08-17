import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShieldCheck, Gift } from "lucide-react";
import { toast } from "sonner";

export default function Footer() {
  const [email, setEmail] = useState("");
  const subscribe = async () => {
    if (!email.includes("@")) return toast.error("Enter a valid email");
    try {
      await api.post("/subscribe", { email });
      toast.success("Subscribed — we'll send you deals & guides");
      setEmail("");
    } catch {
      toast.error("Could not subscribe. Try again.");
    }
  };

  return (
    <footer data-testid="site-footer" className="bg-[#0A0A0A] text-white/70 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 grid gap-8 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2 text-white">
            <span className="grid place-items-center w-9 h-9 rounded-xl bg-primary text-white font-display font-bold text-lg">B</span>
            <span className="font-display text-xl">BandbAir</span>
          </div>
          <p className="text-sm mt-4 max-w-xs">The first fully AI-autopilot booking engine. Search hotels, book homes, earn on every stay.</p>
        </div>
        <div className="text-sm">
          <p className="label-caps text-xs text-primary mb-3">Explore</p>
          <ul className="space-y-2">
            <li><Link to="/search" className="hover:text-white">Hotel search</Link></li>
            <li><Link to="/blog" className="hover:text-white">Travel guides</Link></li>
            <li><Link to="/host" className="hover:text-white">Become a host</Link></li>
            <li><Link to="/refer" className="hover:text-white inline-flex items-center gap-1"><Gift className="w-3.5 h-3.5" /> Refer & earn</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="label-caps text-xs text-primary mb-3">Get deals & guides</p>
          <div className="flex gap-2">
            <Input data-testid="newsletter-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" className="bg-white/5 border-white/20 text-white placeholder:text-white/30 h-10" />
            <Button data-testid="newsletter-subscribe" onClick={subscribe} className="rounded-full bg-primary hover:bg-[#C84B3A] shrink-0">Join</Button>
          </div>
          <p className="text-xs text-white/40 mt-2">No spam. Unsubscribe anytime.</p>
        </div>
        <div className="text-sm">
          <p className="label-caps text-xs text-primary mb-3">Ownership</p>
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
            <p data-testid="owner-attribution">Owned &amp; operated by <strong className="text-white">Jeremy Shirley</strong><br />100% Owner · All rights reserved.</p>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/40">
        © {new Date().getFullYear()} BandbAir Booking · Owned 100% by Jeremy Shirley · Secure payments by Stripe
      </div>
    </footer>
  );
}
