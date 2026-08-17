import { useEffect, useState } from "react";
import { api, API } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RefreshCw as SyncIcon, Copy, Loader2, Check } from "lucide-react";
import { toast } from "sonner";

export default function CalendarSync() {
  const [listings, setListings] = useState([]);
  const [urls, setUrls] = useState({});
  const [busy, setBusy] = useState(null);
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    api.get("/listings").then((r) => setListings(r.data.slice(0, 8)));
  }, []);

  const sync = async (lid) => {
    const url = (urls[lid] || "").trim();
    if (!url) return toast.error("Paste an iCal (.ics) URL to sync");
    setBusy(lid);
    try {
      const r = await api.post(`/listings/${lid}/calendar-sync`, { ical_url: url });
      toast.success(`Synced — ${r.data.blocked_ranges} booked date ranges imported`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Sync failed. Check the URL.");
    } finally {
      setBusy(null);
    }
  };

  const copyFeed = (lid) => {
    const feed = `${API}/listings/${lid}/calendar.ics`;
    navigator.clipboard.writeText(feed);
    setCopied(lid);
    toast.success("Export feed URL copied");
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 mt-6" data-testid="calendar-sync-panel">
      <div className="flex items-center gap-2 mb-2">
        <SyncIcon className="w-5 h-5 text-primary" />
        <h3 className="font-dash font-bold text-lg">Calendar Sync</h3>
      </div>
      <p className="text-white/50 text-sm mb-5">
        Two-way sync with Airbnb, Booking.com or any hotel channel. Paste their iCal link to block those dates on your site,
        and share your export feed so they block yours — no double bookings across channels.
      </p>
      <div className="space-y-4">
        {listings.map((l) => (
          <div key={l.id} className="border border-white/10 rounded-xl p-4" data-testid={`sync-row-${l.id}`}>
            <p className="font-medium mb-2">{l.title}</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                data-testid={`sync-url-${l.id}`}
                value={urls[l.id] || ""}
                onChange={(e) => setUrls({ ...urls, [l.id]: e.target.value })}
                placeholder="https://…channel-calendar.ics"
                className="bg-white/5 border-white/20 text-white placeholder:text-white/30"
              />
              <Button data-testid={`sync-button-${l.id}`} onClick={() => sync(l.id)} disabled={busy === l.id} className="rounded-full bg-primary hover:bg-[#C84B3A] gap-2 shrink-0">
                {busy === l.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <SyncIcon className="w-4 h-4" />} Sync
              </Button>
              <Button data-testid={`feed-copy-${l.id}`} onClick={() => copyFeed(l.id)} variant="outline" className="rounded-full border-white/20 bg-transparent text-white hover:bg-white/10 gap-2 shrink-0">
                {copied === l.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} Export feed
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
