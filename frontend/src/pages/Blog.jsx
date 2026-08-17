import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import { BookOpen, ArrowRight } from "lucide-react";

export default function Blog() {
  const [posts, setPosts] = useState([]);
  useEffect(() => {
    api.get("/blog").then((r) => setPosts(r.data));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 min-h-[calc(100vh-4rem)]">
      <p className="label-caps text-xs text-primary flex items-center gap-2"><BookOpen className="w-4 h-4" /> Travel Guides</p>
      <h1 className="font-display text-3xl sm:text-5xl tracking-tight mt-2">Stories & tips for smarter travel</h1>

      <div className="grid md:grid-cols-3 gap-8 mt-10">
        {posts.map((p, i) => (
          <motion.div key={p.slug} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Link to={`/blog/${p.slug}`} data-testid={`blog-card-${p.slug}`} className="group block">
              <div className="rounded-2xl overflow-hidden aspect-[4/3] bg-muted">
                <img src={p.cover} alt={p.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
              </div>
              <h3 className="font-display text-xl mt-4 group-hover:text-primary transition-colors">{p.title}</h3>
              <p className="text-muted-foreground text-sm mt-2 leading-relaxed">{p.excerpt}</p>
              <span className="inline-flex items-center gap-1 text-primary text-sm font-semibold mt-3">Read guide <ArrowRight className="w-4 h-4" /></span>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
