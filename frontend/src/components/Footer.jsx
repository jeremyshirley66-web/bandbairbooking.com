import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t border-brand-charcoal/10 mt-24" data-testid="site-footer">
      <div className="mx-auto max-w-7xl px-6 lg:px-10 py-16 grid grid-cols-2 md:grid-cols-4 gap-10">
        <div className="col-span-2">
          <div className="font-display text-3xl">bnb<span className="text-brand-terracotta">·</span>arbooking</div>
          <p className="mt-4 text-sm text-brand-charcoal/70 max-w-sm">Autopilot AI booking engine. Editorial stays. White-label flights, hotels, cars. Everything you need to book — nothing you don't.</p>
        </div>
        <div>
          <div className="eyebrow mb-4">Explore</div>
          <ul className="space-y-2 text-sm">
            <li><Link to="/stays" className="link-underline">Stays</Link></li>
            <li><Link to="/travel" className="link-underline">Flights & Hotels</Link></li>
            <li><Link to="/concierge" className="link-underline">Concierge</Link></li>
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-4">Company</div>
          <ul className="space-y-2 text-sm text-brand-charcoal/70">
            <li>bnbarbooking.com</li>
            <li>Powered by Travelpayouts</li>
            <li>Secure by Stripe</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-brand-charcoal/10">
        <div className="mx-auto max-w-7xl px-6 lg:px-10 py-6 text-xs text-brand-charcoal/60 flex flex-col md:flex-row justify-between gap-2">
          <div>© {new Date().getFullYear()} BnB Arbooking. All rights reserved.</div>
          <div className="tracking-[0.25em] uppercase">Designed with intent.</div>
        </div>
      </div>
    </footer>
  );
}
