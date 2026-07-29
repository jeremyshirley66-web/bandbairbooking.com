import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plane, Building2, Car, ExternalLink } from "lucide-react";

/**
 * Travelpayouts white-label embed page.
 * Uses Travelpayouts affiliate links with the configured MARKER — every booking
 * completed inside these widgets pays the platform an affiliate commission.
 * Marker is set in backend/.env (TRAVELPAYOUTS_MARKER) and served via /api/travel/config.
 */
export default function TravelPage() {
  const [cfg, setCfg] = useState({ marker: "", token: "", affiliate_dashboard_url: "" });

  useEffect(() => {
    api.get("/travel/config").then((r) => setCfg(r.data)).catch(() => {});
  }, []);

  const marker = cfg.marker || "YOUR_MARKER";

  const flights = `https://tp.media/content?promo_id=8624&shmarker=${marker}&trs=&target_host=www.aviasales.com%2Fsearch&locale=en&powered_by=true&border_radius=0&plain=true&color_button=%23D17A43&color_button_text=%23FFFFFF&color_border=%23E3DED1&promo_id=8624&campaign_id=100`;
  const hotels = `https://tp.media/content?promo_id=4038&shmarker=${marker}&locale=en&powered_by=true&border_radius=0&plain=true&color_button=%23D17A43&color_button_text=%23FFFFFF&color_border=%23E3DED1&campaign_id=101`;
  const cars = `https://tp.media/content?promo_id=8969&shmarker=${marker}&trs=&locale=en&powered_by=true&border_radius=0&plain=true&color_button=%23D17A43&color_button_text=%23FFFFFF&color_border=%23E3DED1&campaign_id=10`;

  const linkAviasales = `https://www.aviasales.com/?marker=${marker}`;
  const linkHotellook = `https://search.hotellook.com/?marker=${marker}`;
  const linkRentalcars = `https://cars.travelpayouts.com/?marker=${marker}`;

  return (
    <div className="mx-auto max-w-7xl px-6 lg:px-10 py-16" data-testid="travel-page">
      <div className="mb-10">
        <div className="eyebrow">White-Label Meta-Search</div>
        <h1 className="font-display text-4xl md:text-5xl mt-3">Flights · Hotels · Cars.</h1>
        <p className="text-brand-charcoal/70 mt-3 max-w-xl">Real-time inventory across 700+ providers, powered by Travelpayouts. Every booking pays BnB Arbooking a commission automatically.</p>
        {!cfg.marker && (
          <div className="mt-6 border border-brand-terracotta/40 bg-brand-terracotta/5 p-4 text-sm" data-testid="marker-warning">
            <b className="uppercase tracking-[0.15em] text-[11px] text-brand-terracotta">Setup Required</b>
            <p className="mt-1 text-brand-charcoal/80">
              Add your <code>TRAVELPAYOUTS_MARKER</code> to <code>backend/.env</code> to activate commission tracking.
              Get it at <a className="link-underline" href={cfg.affiliate_dashboard_url || "https://www.travelpayouts.com/"} target="_blank" rel="noreferrer">Travelpayouts Dashboard →</a>
            </p>
          </div>
        )}
      </div>

      <Tabs defaultValue="flights" className="w-full">
        <TabsList className="rounded-none bg-transparent border-b border-brand-charcoal/15 w-full justify-start h-auto p-0 gap-8" data-testid="travel-tabs">
          <TabsTrigger value="flights" className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-brand-terracotta data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 pb-4 uppercase tracking-[0.18em] text-[12px]" data-testid="tab-flights">
            <Plane size={14} strokeWidth={1.5} className="mr-2" /> Flights
          </TabsTrigger>
          <TabsTrigger value="hotels" className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-brand-terracotta data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 pb-4 uppercase tracking-[0.18em] text-[12px]" data-testid="tab-hotels">
            <Building2 size={14} strokeWidth={1.5} className="mr-2" /> Hotels
          </TabsTrigger>
          <TabsTrigger value="cars" className="rounded-none border-0 border-b-2 border-transparent data-[state=active]:border-brand-terracotta data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 pb-4 uppercase tracking-[0.18em] text-[12px]" data-testid="tab-cars">
            <Car size={14} strokeWidth={1.5} className="mr-2" /> Cars
          </TabsTrigger>
        </TabsList>

        <TabsContent value="flights" className="mt-8">
          <WidgetFrame src={flights} fallbackHref={linkAviasales} label="Search flights on Aviasales" testId="flights-widget" />
        </TabsContent>
        <TabsContent value="hotels" className="mt-8">
          <WidgetFrame src={hotels} fallbackHref={linkHotellook} label="Search hotels on Hotellook" testId="hotels-widget" />
        </TabsContent>
        <TabsContent value="cars" className="mt-8">
          <WidgetFrame src={cars} fallbackHref={linkRentalcars} label="Search car rentals" testId="cars-widget" />
        </TabsContent>
      </Tabs>

      <div className="mt-16 border-t border-brand-charcoal/10 pt-10">
        <div className="eyebrow">Direct Partner Links</div>
        <p className="text-brand-charcoal/70 mt-2 text-sm">Send guests directly with your marker attached. Every conversion is commissionable.</p>
        <div className="mt-6 grid md:grid-cols-3 gap-4">
          <PartnerLink href={linkAviasales} title="Aviasales" desc="Meta-search across 700+ airlines" icon={<Plane size={16} />} testId="partner-aviasales" />
          <PartnerLink href={linkHotellook} title="Hotellook" desc="Compare 300k+ hotels" icon={<Building2 size={16} />} testId="partner-hotellook" />
          <PartnerLink href={linkRentalcars} title="Rentalcars" desc="Car rentals in 160+ countries" icon={<Car size={16} />} testId="partner-rentalcars" />
        </div>
      </div>
    </div>
  );
}

function WidgetFrame({ src, fallbackHref, label, testId }) {
  return (
    <div className="border border-brand-charcoal/15 bg-white" data-testid={testId}>
      <iframe
        title={label}
        src={src}
        style={{ width: "100%", height: 640, border: 0 }}
        loading="lazy"
      />
      <div className="border-t border-brand-charcoal/10 px-5 py-3 flex items-center justify-between text-sm">
        <span className="text-brand-charcoal/60">Powered by Travelpayouts</span>
        <a href={fallbackHref} target="_blank" rel="noreferrer" className="link-underline flex items-center gap-1 uppercase tracking-[0.15em] text-[11px]">
          Open in new tab <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}

function PartnerLink({ href, title, desc, icon, testId }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" data-testid={testId}
      className="block border border-brand-charcoal/15 bg-white p-6 hover:border-brand-terracotta transition-colors duration-300">
      <div className="flex items-center gap-3 text-brand-terracotta">{icon}<span className="font-display text-xl text-brand-charcoal">{title}</span></div>
      <p className="mt-2 text-sm text-brand-charcoal/70">{desc}</p>
      <div className="mt-4 flex items-center gap-1 text-[11px] uppercase tracking-[0.18em]">Open <ExternalLink size={11} /></div>
    </a>
  );
}
