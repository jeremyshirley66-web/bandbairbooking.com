import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";

export default function Footer() {
  return (
    <footer data-testid="site-footer" className="bg-[#0A0A0A] text-white/70 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 grid gap-8 md:grid-cols-3">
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
            <li><Link to="/" className="hover:text-white">Featured stays</Link></li>
            <li><Link to="/search" className="hover:text-white">Hotel search</Link></li>
            <li><Link to="/host" className="hover:text-white">Become a host</Link></li>
            <li><Link to="/dashboard" className="hover:text-white">SmartMoney dashboard</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="label-caps text-xs text-primary mb-3">Ownership</p>
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
            <p data-testid="owner-attribution">
              Owned &amp; operated by <strong className="text-white">Jeremy Shirley</strong>
              <br />100% Owner · All rights reserved.
            </p>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/40">
        © {new Date().getFullYear()} BandbAir Booking · Owned 100% by Jeremy Shirley · Secure payments by Stripe
      </div>
    </footer>
  );
}
