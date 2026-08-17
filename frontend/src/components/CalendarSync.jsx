import { useEffect, useState, useCallback } from "react";
import { api, API } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RefreshCw as SyncIcon, Copy, Loader2, Check, CalendarClock } from "lucide-react";
import { toast } from "sonner";

export default function CalendarSync() {
  const [listings, setListings] = useState([]);
  const [urls, setUrls] = useState({});
  const [busy, setBusy] = useState(null);
  const [copied, setCopied] = useState(null);
  const [health, setHealth] = useState({});

  const loadHealth = useCallback(() => {
    api.get("/calendar/health").then((r) => {
      const map = {};
      (r.data.listings || []).forEach((l) => { map[l.id] = l; });
      setHealth(map);
    });
  }, []);

  useEffect(() => {
    api.get("/listings").then((r) => setListings(r.data.slice(0, 8)));
    loadHealth();
  }, [loadHealth]);

  const sync = async (lid) => {
    const list = (urls[lid] || "").split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    if (list.length === 0) return toast.error("Paste one or more iCal (.ics) URLs — one per line");
    setBusy(lid);
    try {
      const r = await api.post(`/listings/${lid}/calendar-sync`, { ical_urls: list });
      toast.success(`Merged ${r.data.sources_ok}/${r.data.sources} channels — ${r.data.blocked_ranges} blocked date ranges`);
      loadHealth();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Sync failed. Check the URLs.");
      loadHealth();
    } finally {
      setBusy(null);
    }
  };

  const copyFeed = (lid) => {
    navigator.clipboard.writeText(`${API}/listings/${lid}/calendar.ics`);
    setCopied(lid);
    toast.success("Export feed URL copied");
    setTimeout(() => setCopied(null), 1500);
  };

  const hostOf = (u) => { try { return new URL(u).hostname; } catch { return u; } };

  return (
    <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 mt-6" data-testid="calendar-sync-panel">
      <div className="flex items-center gap-2 mb-2">
        <SyncIcon className="w-5 h-5 text-primary" />
        <h3 className="font-dash font-bold text-lg">Calendar Sync</h3>
      </div>
      <p className="text-white/50 text-sm mb-4">
        Merge multiple channels per listing — paste Airbnb, Booking.com, VRBO iCal links (one per line) to block those dates on your site.
        Share your export feed so channels block yours. No double bookings anywhere.
      </p>
      <p className="text-white/40 text-xs mb-5 flex items-center gap-1.5">
        <CalendarClock className="w-3.5 h-3.5" /> Auto re-syncs every morning (6:00 UTC) so dates never drift.
      </p>
      <div className="space-y-4">
        {listings.map((l) => {
          const sources = health[l.id]?.sources || [];
          return (
            <div key={l.id} className="border border-white/10 rounded-xl p-4" data-testid={`sync-row-${l.id}`}>
              <p className="font-medium mb-2">{l.title}</p>
              <Textarea
                data-testid={`sync-url-${l.id}`}
                value={urls[l.id] || ""}
                onChange={(e) => setUrls({ ...urls, [l.id]: e.target.value })}
                placeholder={"https://airbnb.com/calendar/...ics\nhttps://admin.booking.com/...ics"}
                rows={2}
                className="bg-white/5 border-white/20 text-white placeholder:text-white/30 text-sm"
              />
              {sources.length > 0 && (
                <div className="mt-3 space-y-1.5" data-testid={`sync-health-${l.id}`}>
                  {sources.map((s, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${s.ok === false ? "bg-red-500" : s.ok ? "bg-emerald-500" : "bg-white/30"}`} />
                      <span className="text-white/70 truncate">{hostOf(s.url)}</span>
                      <span className="text-white/40">
                        {s.ok === false ? "· error" : s.ok ? `· ${s.ranges} dates` : "· not checked"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2 mt-3">
                <Button data-testid={`sync-button-${l.id}`} onClick={() => sync(l.id)} disabled={busy === l.id} className="rounded-full bg-primary hover:bg-[#C84B3A] gap-2">
                  {busy === l.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <SyncIcon className="w-4 h-4" />} Sync channels
                </Button>
                <Button data-testid={`feed-copy-${l.id}`} onClick={() => copyFeed(l.id)} variant="outline" className="rounded-full border-white/20 bg-transparent text-white hover:bg-white/10 gap-2">
                  {copied === l.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} Export feed
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
