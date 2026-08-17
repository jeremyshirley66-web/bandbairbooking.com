import { Link } from "react-router-dom";
import { Star, Users, BedDouble } from "lucide-react";
import { money } from "@/lib/api";
import { motion } from "framer-motion";

export default function ListingCard({ listing, index = 0, className = "" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: (index % 6) * 0.06 }}
      className={className}
    >
      <Link
        to={`/stays/${listing.id}`}
        data-testid={`listing-card-${listing.id}`}
        className="group block h-full"
      >
        <div className="relative overflow-hidden rounded-2xl aspect-[4/3] bg-muted">
          <img
            src={listing.image}
            alt={listing.title}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute top-3 left-3 bg-white/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold label-caps">
            {listing.property_type}
          </div>
        </div>
        <div className="pt-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-lg leading-snug tracking-tight group-hover:text-primary transition-colors">
              {listing.title}
            </h3>
            <span className="flex items-center gap-1 text-sm font-semibold shrink-0">
              <Star className="w-4 h-4 fill-primary text-primary" /> {listing.rating}
            </span>
          </div>
          <p className="text-muted-foreground text-sm mt-1">{listing.location}</p>
          <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {listing.max_guests} guests</span>
            <span className="flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" /> {listing.bedrooms} bd</span>
          </div>
          <p className="mt-3 text-base">
            <span className="font-display text-xl font-semibold">{money(listing.price_per_night)}</span>
            <span className="text-muted-foreground text-sm"> / night</span>
          </p>
        </div>
      </Link>
    </motion.div>
  );
}
