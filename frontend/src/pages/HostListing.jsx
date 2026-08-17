import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, money } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, Loader2, Wand2 } from "lucide-react";
import { toast } from "sonner";

const TYPES = ["Apartment", "Villa", "Cabin", "House"];
const IMAGES = [
  "https://images.unsplash.com/photo-1594873604892-b599f847e859?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
  "https://images.unsplash.com/photo-1638985787285-46f05ff063f2?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200",
  "https://images.pexels.com/photos/6585598/pexels-photo-6585598.jpeg?auto=compress&cs=tinysrgb&w=1200",
];

export default function HostListing() {
  const nav = useNavigate();
  const [f, setF] = useState({ title: "", location: "", property_type: "Apartment", highlights: "", price_per_night: 120, description: "", amenities: [] });
  const [gen, setGen] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  const generate = async () => {
    if (!f.title || !f.location) return toast.error("Add a title and location first");
    setGen(true);
    try {
      const r = await api.post("/ai/generate-listing", { title: f.title, location: f.location, property_type: f.property_type, highlights: f.highlights });
      setF((s) => ({ ...s, description: r.data.description || s.description, price_per_night: r.data.suggested_price || s.price_per_night, amenities: r.data.amenities || [] }));
      toast.success("AI drafted your listing ✦");
    } catch {
      toast.error("AI generation failed. Try again.");
    } finally {
      setGen(false);
    }
  };

  const publish = async () => {
    if (!f.title || !f.location || !f.description) return toast.error("Fill title, location and description");
    setSaving(true);
    try {
      const img = IMAGES[Math.floor(Math.random() * IMAGES.length)];
      const r = await api.post("/listings", {
        title: f.title, location: f.location, property_type: f.property_type,
        price_per_night: +f.price_per_night, description: f.description, amenities: f.amenities, image: img,
      });
      toast.success("Listing published!");
      nav(`/stays/${r.data.id}`);
    } catch {
      toast.error("Could not publish.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#0A0A0A] text-white min-h-[calc(100vh-4rem)] grain">
      <div className="relative max-w-3xl mx-auto px-5 sm:px-8 py-14">
        <p className="label-caps text-xs text-primary flex items-center gap-2"><Sparkles className="w-4 h-4" /> AI Autopilot Listing</p>
        <h1 className="font-dash font-black text-3xl sm:text-5xl mt-3">List your place in minutes.</h1>
        <p className="text-white/60 mt-3">Add a few details and let AI write the description, suggest a nightly price, and pick amenities.</p>

        <div className="mt-10 space-y-5 bg-[#121212] border border-white/10 rounded-3xl p-6 sm:p-8">
          <div>
            <Label className="text-xs label-caps text-white/70">Title</Label>
            <Input data-testid="host-title" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Sunlit Loft with River Views" className="mt-1 bg-white/5 border-white/20 text-white placeholder:text-white/30" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs label-caps text-white/70">Location</Label>
              <Input data-testid="host-location" value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="City, Country" className="mt-1 bg-white/5 border-white/20 text-white placeholder:text-white/30" />
            </div>
            <div>
              <Label className="text-xs label-caps text-white/70">Property type</Label>
              <Select value={f.property_type} onValueChange={(v) => set("property_type", v)}>
                <SelectTrigger data-testid="host-type" className="mt-1 bg-white/5 border-white/20 text-white"><SelectValue /></SelectTrigger>
                <SelectContent>{TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs label-caps text-white/70">Highlights (for AI)</Label>
            <Input data-testid="host-highlights" value={f.highlights} onChange={(e) => set("highlights", e.target.value)} placeholder="rooftop terrace, walk to metro, pet friendly" className="mt-1 bg-white/5 border-white/20 text-white placeholder:text-white/30" />
          </div>

          <Button data-testid="host-generate-button" onClick={generate} disabled={gen} className="w-full rounded-full bg-secondary hover:bg-secondary/90 gap-2">
            {gen ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />} Generate with AI
          </Button>

          <div>
            <Label className="text-xs label-caps text-white/70">Description</Label>
            <Textarea data-testid="host-description" value={f.description} onChange={(e) => set("description", e.target.value)} rows={5} placeholder="AI-generated description will appear here…" className="mt-1 bg-white/5 border-white/20 text-white placeholder:text-white/30" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4 items-end">
            <div>
              <Label className="text-xs label-caps text-white/70">Price / night (USD)</Label>
              <Input data-testid="host-price" type="number" value={f.price_per_night} onChange={(e) => set("price_per_night", e.target.value)} className="mt-1 bg-white/5 border-white/20 text-white" />
            </div>
            {f.amenities.length > 0 && <p className="text-xs text-white/50">Amenities: {f.amenities.join(", ")}</p>}
          </div>

          <Button data-testid="host-publish-button" onClick={publish} disabled={saving} className="w-full h-12 rounded-full bg-primary hover:bg-[#C84B3A] text-base">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : `Publish listing · ${money(+f.price_per_night)}/night`}
          </Button>
        </div>
      </div>
    </div>
  );
}
