import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Sparkles, User2, LogOut, ShieldCheck } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const navCls = ({ isActive }) =>
  `link-underline text-[13px] tracking-[0.18em] uppercase ${isActive ? "text-brand-terracotta" : "text-brand-charcoal/80 hover:text-brand-charcoal"}`;

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="glass sticky top-0 z-40" data-testid="site-header">
      <div className="mx-auto max-w-7xl px-6 lg:px-10 h-20 flex items-center justify-between">
        <Link to="/" className="flex items-baseline gap-2" data-testid="brand-link">
          <span className="font-display text-2xl leading-none">bnb<span className="text-brand-terracotta">·</span>arbooking</span>
          <span className="eyebrow hidden md:inline text-[10px]">Autopilot Travel</span>
        </Link>
        <nav className="hidden md:flex items-center gap-10">
          <NavLink to="/stays" className={navCls} data-testid="nav-stays">Stays</NavLink>
          <NavLink to="/travel" className={navCls} data-testid="nav-travel">Flights · Hotels · Cars</NavLink>
          <NavLink to="/concierge" className={navCls} data-testid="nav-concierge">Concierge</NavLink>
        </nav>
        <div className="flex items-center gap-3">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 border border-brand-charcoal/20 px-3 h-10 hover:bg-brand-sand/50 transition-colors duration-300" data-testid="user-menu-trigger">
                  <User2 size={16} strokeWidth={1.5} />
                  <span className="text-[12px] uppercase tracking-[0.15em]">{user.name.split(" ")[0]}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-body font-normal text-xs text-brand-charcoal/60">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/bookings")} data-testid="menu-bookings">My Bookings</DropdownMenuItem>
                {user.role === "admin" && (
                  <DropdownMenuItem onClick={() => navigate("/admin")} data-testid="menu-admin">
                    <ShieldCheck size={14} className="mr-2" /> Admin Console
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => { logout(); navigate("/"); }} data-testid="menu-logout">
                  <LogOut size={14} className="mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" className="hidden sm:inline-flex rounded-none text-[12px] uppercase tracking-[0.18em]" onClick={() => navigate("/login")} data-testid="header-signin-btn">Sign in</Button>
              <Button className="rounded-none bg-brand-charcoal hover:bg-brand-charcoal/90 text-white text-[12px] uppercase tracking-[0.18em] h-10 px-5" onClick={() => navigate("/register")} data-testid="header-join-btn">
                <Sparkles size={14} className="mr-2" /> Join
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
