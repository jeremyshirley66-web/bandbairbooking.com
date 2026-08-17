import { useEffect, useState } from "react";
import { api, money2 } from "@/lib/api";
import { TrendingUp, Home, MousePointerClick, Wallet, ArrowUpRight, Gift } from "lucide-react";
import { BarChart, Bar, ResponsiveContainer, XAxis, Tooltip, Cell } from "recharts";
import { motion } from "framer-motion";
import CalendarSync from "@/components/CalendarSync";

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [refs, setRefs] = useState(null);

  useEffect(() => {
    api.get("/dashboard/stats").then((r) => setS(r.data));
    api.get("/referral-stats").then((r) => setRefs(r.data));
  }, []);

  if (!s) return <div className="bg-[#0A0A0A] min-h-[calc(100vh-4rem)] text-white/50 px-8 py-20">Loading SmartMoney…</div>;

  const cards = [
    { label: "Total Earnings", value: money2(s.total_earnings), icon: Wallet, accent: true },
    { label: "Direct Booking Revenue", value: money2(s.direct_revenue), icon: Home },
    { label: "Affiliate Commission", value: money2(s.affiliate_commission), icon: TrendingUp },
    { label: "Affiliate Clicks", value: s.affiliate_clicks, icon: MousePointerClick },
  ];

  const chartData = [
    { name: "Host", v: s.host_earnings },
    { name: "Affiliate", v: s.affiliate_commission },
    { name: "Revenue", v: s.direct_revenue },
  ];

  return (
    <div className="bg-[#0A0A0A] text-white min-h-[calc(100vh-4rem)] grain">
      <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-12">
        <p className="label-caps text-xs text-primary">SmartMoney Generator</p>
        <h1 className="font-dash font-black text-3xl sm:text-5xl mt-2">Your money, on autopilot.</h1>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-10">
          {cards.map((c, i) => (
            <motion.div
              key={c.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              data-testid={`stat-${c.label.toLowerCase().replace(/\s/g, "-")}`}
              className={`rounded-2xl p-6 border ${c.accent ? "bg-primary border-primary" : "bg-[#121212] border-white/10"}`}
            >
              <c.icon className={`w-6 h-6 ${c.accent ? "text-white" : "text-primary"}`} />
              <p className={`font-dash font-black text-3xl mt-4 ${c.accent ? "text-white" : ""}`}>{c.value}</p>
              <p className={`text-sm mt-1 ${c.accent ? "text-white/80" : "text-white/50"}`}>{c.label}</p>
            </motion.div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6 mt-6">
          <div className="lg:col-span-2 bg-[#121212] border border-white/10 rounded-2xl p-6">
            <h3 className="font-dash font-bold text-lg mb-6">Earnings breakdown</h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData}>
                <XAxis dataKey="name" stroke="#71717a" tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} contentStyle={{ background: "#000", border: "1px solid #333", borderRadius: 12, color: "#fff" }} formatter={(v) => money2(v)} />
                <Bar dataKey="v" radius={[8, 8, 0, 0]}>
                  {chartData.map((_, i) => <Cell key={i} fill={i === 0 ? "#E05A47" : i === 1 ? "#064E3B" : "#a1a1aa"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-[#121212] border border-white/10 rounded-2xl p-6">
            <h3 className="font-dash font-bold text-lg mb-4">Confirmed bookings</h3>
            <p className="font-dash font-black text-6xl text-primary">{s.confirmed_bookings}</p>
            <p className="text-white/50 text-sm mt-2">paid & confirmed stays</p>
            <div className="mt-6 flex items-center gap-2 text-secondary text-sm font-semibold">
              <ArrowUpRight className="w-4 h-4" /> 85% host payout rate
            </div>
          </div>
        </div>

        <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 mt-6">
          <h3 className="font-dash font-bold text-lg mb-4">Recent bookings</h3>
          {s.recent_bookings.length === 0 ? (
            <p className="text-white/40 text-sm py-6">No bookings yet — share your listings to start earning.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {s.recent_bookings.map((b) => (
                <div key={b.id} data-testid={`booking-row-${b.id}`} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium">{b.listing_title}</p>
                    <p className="text-xs text-white/40">{b.guest_name} · {b.nights} nights · {b.check_in}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{money2(b.total)}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${b.payment_status === "paid" ? "bg-secondary text-white" : "bg-white/10 text-white/60"}`}>
                      {b.payment_status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {refs && (
          <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 mt-6" data-testid="referral-panel">
            <div className="flex items-center gap-2 mb-1">
              <Gift className="w-5 h-5 text-primary" />
              <h3 className="font-dash font-bold text-lg">Referrals</h3>
            </div>
            <p className="text-white/50 text-sm mb-5">Everyone who shares their link and the friends they bring in.</p>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="bg-white/5 rounded-2xl p-5">
                <p className="font-dash font-black text-3xl">{refs.referrers}</p>
                <p className="text-white/50 text-sm mt-1">referrers</p>
              </div>
              <div className="bg-white/5 rounded-2xl p-5">
                <p className="font-dash font-black text-3xl">{refs.total_referred}</p>
                <p className="text-white/50 text-sm mt-1">friends booked</p>
              </div>
              <div className="bg-primary rounded-2xl p-5">
                <p className="font-dash font-black text-3xl text-white">{money2(refs.payout_est)}</p>
                <p className="text-white/80 text-sm mt-1">referral payouts</p>
              </div>
            </div>
            {refs.top && refs.top.length > 0 ? (
              <div className="divide-y divide-white/10">
                {refs.top.map((t, i) => (
                  <div key={i} data-testid={`top-referrer-${i}`} className="flex items-center justify-between py-3">
                    <span className="text-sm">#{i + 1} · {t.email}</span>
                    <span className="text-sm text-white/60">{t.count} booked · <span className="text-secondary font-semibold">{money2(t.earned)}</span></span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-white/40 text-sm">No referral bookings yet — share the Refer &amp; Earn link to start.</p>
            )}
          </div>
        )}

        <CalendarSync />
      </div>
    </div>
  );
}
