import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, Edit3, ShieldCheck } from "lucide-react";

export default function AdminPage() {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-24 text-center text-brand-charcoal/60">Loading…</div>;
  if (!user || user.role !== "admin") return <Navigate to="/login" replace />;

  return (
    <div className="mx-auto max-w-7xl px-6 lg:px-10 py-12" data-testid="admin-page">
      <div className="flex items-center gap-3">
        <ShieldCheck size={20} strokeWidth={1.5} className="text-brand-terracotta" />
        <div className="eyebrow">Admin Console</div>
      </div>
      <h1 className="font-display text-4xl md:text-5xl mt-3">Operations.</h1>

      <Metrics />

      <Tabs defaultValue="properties" className="mt-12">
        <TabsList className="rounded-none bg-transparent border-b border-brand-charcoal/15 w-full justify-start h-auto p-0 gap-8">
          <TabsTrigger value="properties" className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-brand-terracotta data-[state=active]:bg-transparent px-0 pb-4 uppercase tracking-[0.18em] text-[12px]" data-testid="admin-tab-properties">Properties</TabsTrigger>
          <TabsTrigger value="bookings" className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-brand-terracotta data-[state=active]:bg-transparent px-0 pb-4 uppercase tracking-[0.18em] text-[12px]" data-testid="admin-tab-bookings">Bookings</TabsTrigger>
        </TabsList>
        <TabsContent value="properties" className="mt-8"><PropertiesAdmin /></TabsContent>
        <TabsContent value="bookings" className="mt-8"><BookingsAdmin /></TabsContent>
      </Tabs>
    </div>
  );
}

function Metrics() {
  const [m, setM] = useState({ properties: 0, bookings: 0, confirmed: 0, revenue: 0 });
  useEffect(() => { api.get("/admin/metrics").then((r) => setM(r.data)); }, []);
  const cells = [
    ["Properties", m.properties],
    ["Total Bookings", m.bookings],
    ["Confirmed", m.confirmed],
    ["Revenue", `$${Math.round(m.revenue).toLocaleString()}`],
  ];
  return (
    <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-0 border border-brand-charcoal/15" data-testid="admin-metrics">
      {cells.map(([l, v], i) => (
        <div key={l} className={`p-6 ${i < 3 ? "md:border-r border-brand-charcoal/15" : ""} ${i < 2 ? "border-b md:border-b-0 border-brand-charcoal/15" : ""}`}>
          <div className="eyebrow">{l}</div>
          <div className="mt-2 font-display text-3xl">{v}</div>
        </div>
      ))}
    </div>
  );
}

const EMPTY = {
  title: "", location: "", country: "", description: "",
  price_per_night: 0, bedrooms: 1, bathrooms: 1, max_guests: 2,
  amenities: [], images: [], hero_image: "", featured: false, tag: "",
};

function PropertiesAdmin() {
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);

  const load = () => api.get("/properties").then((r) => setItems(r.data));
  useEffect(() => { load(); }, []);

  const startCreate = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const startEdit = (p) => { setEditing(p.id); setForm({ ...EMPTY, ...p, amenities: p.amenities || [], images: p.images || [] }); setOpen(true); };

  const save = async () => {
    const body = { ...form, amenities: typeof form.amenities === "string" ? form.amenities.split(",").map(s => s.trim()).filter(Boolean) : form.amenities,
      images: typeof form.images === "string" ? form.images.split(",").map(s => s.trim()).filter(Boolean) : form.images,
      price_per_night: +form.price_per_night, bedrooms: +form.bedrooms, bathrooms: +form.bathrooms, max_guests: +form.max_guests };
    try {
      if (editing) { await api.put(`/properties/${editing}`, body); toast.success("Property updated"); }
      else { await api.post("/properties", body); toast.success("Property created"); }
      setOpen(false); load();
    } catch (e) { toast.error(e?.response?.data?.detail || "Save failed"); }
  };

  const remove = async (id) => {
    if (!confirm("Delete this property?")) return;
    await api.delete(`/properties/${id}`);
    toast.success("Deleted"); load();
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div className="text-sm text-brand-charcoal/70">{items.length} properties</div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-none h-11 bg-brand-charcoal hover:bg-brand-terracotta uppercase tracking-[0.18em] text-[12px] transition-colors duration-300" onClick={startCreate} data-testid="admin-new-property-btn">
              <Plus size={14} className="mr-2" /> New Property
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-none">
            <DialogHeader><DialogTitle className="font-display text-2xl">{editing ? "Edit" : "New"} Property</DialogTitle></DialogHeader>
            <div className="grid grid-cols-2 gap-4">
              <TextField label="Title" value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
              <TextField label="Tag" value={form.tag} onChange={(v) => setForm({ ...form, tag: v })} />
              <TextField label="Location" value={form.location} onChange={(v) => setForm({ ...form, location: v })} />
              <TextField label="Country" value={form.country} onChange={(v) => setForm({ ...form, country: v })} />
              <TextField label="Price / night ($)" type="number" value={form.price_per_night} onChange={(v) => setForm({ ...form, price_per_night: v })} />
              <TextField label="Max Guests" type="number" value={form.max_guests} onChange={(v) => setForm({ ...form, max_guests: v })} />
              <TextField label="Bedrooms" type="number" value={form.bedrooms} onChange={(v) => setForm({ ...form, bedrooms: v })} />
              <TextField label="Bathrooms" type="number" value={form.bathrooms} onChange={(v) => setForm({ ...form, bathrooms: v })} />
              <div className="col-span-2">
                <Label className="eyebrow text-[10px]">Hero Image URL</Label>
                <Input value={form.hero_image} onChange={(e) => setForm({ ...form, hero_image: e.target.value })} className="rounded-none h-11 mt-2" />
              </div>
              <div className="col-span-2">
                <Label className="eyebrow text-[10px]">Images (comma-separated URLs)</Label>
                <Input value={Array.isArray(form.images) ? form.images.join(", ") : form.images} onChange={(e) => setForm({ ...form, images: e.target.value })} className="rounded-none h-11 mt-2" />
              </div>
              <div className="col-span-2">
                <Label className="eyebrow text-[10px]">Amenities (comma-separated)</Label>
                <Input value={Array.isArray(form.amenities) ? form.amenities.join(", ") : form.amenities} onChange={(e) => setForm({ ...form, amenities: e.target.value })} className="rounded-none h-11 mt-2" />
              </div>
              <div className="col-span-2">
                <Label className="eyebrow text-[10px]">Description</Label>
                <Textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-none mt-2" />
              </div>
              <div className="col-span-2 flex items-center gap-3">
                <Switch checked={!!form.featured} onCheckedChange={(v) => setForm({ ...form, featured: v })} data-testid="featured-switch" />
                <Label>Feature on landing</Label>
              </div>
            </div>
            <Button onClick={save} className="rounded-none h-12 bg-brand-charcoal hover:bg-brand-terracotta uppercase tracking-[0.18em] text-[12px] transition-colors duration-300" data-testid="save-property-btn">{editing ? "Update" : "Create"}</Button>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border border-brand-charcoal/15">
        <div className="grid grid-cols-[80px_2fr_1fr_100px_120px] text-[11px] uppercase tracking-[0.15em] bg-brand-sand/50 py-3 px-4">
          <div>Image</div><div>Property</div><div>Location</div><div className="text-right">Price</div><div></div>
        </div>
        {items.map((p) => (
          <div key={p.id} className="grid grid-cols-[80px_2fr_1fr_100px_120px] items-center border-t border-brand-charcoal/10 py-3 px-4" data-testid={`admin-row-${p.id}`}>
            <img src={p.hero_image} alt={p.title} className="h-14 w-14 object-cover" />
            <div>
              <div className="font-display text-base">{p.title}</div>
              <div className="text-xs text-brand-charcoal/60">{p.tag} {p.featured ? "· Featured" : ""}</div>
            </div>
            <div className="text-sm text-brand-charcoal/70">{p.location}</div>
            <div className="text-right">${p.price_per_night.toFixed(0)}</div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => startEdit(p)} className="h-9 w-9 border border-brand-charcoal/20 flex items-center justify-center hover:bg-brand-sand transition-colors duration-300" data-testid={`edit-${p.id}`}><Edit3 size={14} /></button>
              <button onClick={() => remove(p.id)} className="h-9 w-9 border border-brand-charcoal/20 flex items-center justify-center hover:bg-red-50 hover:text-red-700 transition-colors duration-300" data-testid={`delete-${p.id}`}><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TextField({ label, value, onChange, type = "text" }) {
  return (
    <div>
      <Label className="eyebrow text-[10px]">{label}</Label>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="rounded-none h-11 mt-2" />
    </div>
  );
}

function BookingsAdmin() {
  const [items, setItems] = useState([]);
  useEffect(() => { api.get("/bookings").then((r) => setItems(r.data)); }, []);
  return (
    <div className="border border-brand-charcoal/15">
      <div className="grid grid-cols-[2fr_1fr_1fr_120px_120px] text-[11px] uppercase tracking-[0.15em] bg-brand-sand/50 py-3 px-4">
        <div>Property</div><div>Guest</div><div>Dates</div><div className="text-right">Total</div><div className="text-right">Status</div>
      </div>
      {items.length === 0 && <div className="p-8 text-center text-brand-charcoal/60">No bookings yet.</div>}
      {items.map((b) => (
        <div key={b.id} className="grid grid-cols-[2fr_1fr_1fr_120px_120px] items-center border-t border-brand-charcoal/10 py-3 px-4">
          <div className="font-display">{b.property_title}</div>
          <div className="text-sm">{b.guest_name}<div className="text-xs text-brand-charcoal/60">{b.guest_email}</div></div>
          <div className="text-sm">{b.check_in} → {b.check_out}</div>
          <div className="text-right">${b.total_amount.toFixed(0)}</div>
          <div className="text-right"><span className={`inline-block px-2 py-1 text-[10px] uppercase tracking-[0.15em] ${b.status === "confirmed" ? "bg-brand-moss text-brand-bone" : "bg-brand-sand"}`}>{b.status}</span></div>
        </div>
      ))}
    </div>
  );
}
