import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Home, LayoutDashboard, PlusCircle, Sparkles, Ticket, BookOpen } from "lucide-react";

const links = [
  { to: "/", label: "Explore", icon: Home },
  { to: "/search", label: "Hotels", icon: Sparkles },
  { to: "/blog", label: "Guides", icon: BookOpen },
  { to: "/host", label: "Become a Host", icon: PlusCircle },
  { to: "/lookup", label: "My Bookings", icon: Ticket },
];

export default function Navbar() {
  const { pathname } = useLocation();
  const dark = pathname.startsWith("/dashboard");
  return (
    <header
      data-testid="main-navbar"
      className={`sticky top-0 z-50 backdrop-blur-xl border-b ${
        dark ? "bg-black/70 border-white/10 text-white" : "bg-white/70 border-black/5 text-[#0F1115]"
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <Link to="/" data-testid="brand-logo" className="flex items-center gap-2 group">
          <span className="grid place-items-center w-9 h-9 rounded-xl bg-primary text-white font-display font-bold text-lg group-hover:rotate-6 transition-transform">B</span>
          <span className="font-display text-xl tracking-tight">BandbAir</span>
        </Link>
        <nav className="hidden md:flex items-center gap-1">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              data-testid={`nav-${l.label.toLowerCase().replace(/\s/g, "-")}`}
              className={`px-4 py-2 text-sm font-medium rounded-full transition-colors ${
                pathname === l.to ? "bg-primary/10 text-primary" : "hover:bg-black/5"
              } ${dark && pathname !== l.to ? "hover:bg-white/10" : ""}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <Link to="/dashboard" data-testid="nav-dashboard">
          <Button className="rounded-full bg-secondary hover:bg-secondary/90 text-white gap-2">
            <LayoutDashboard className="w-4 h-4" /> SmartMoney
          </Button>
        </Link>
      </div>
    </header>
  );
}
