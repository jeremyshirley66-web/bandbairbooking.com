import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { ArrowLeft } from "lucide-react";

export default function BlogPost() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  useEffect(() => {
    api.get(`/blog/${slug}`).then((r) => setPost(r.data)).catch(() => setPost(false));
  }, [slug]);

  if (post === null) return <div className="max-w-3xl mx-auto px-8 py-20 text-muted-foreground">Loading…</div>;
  if (post === false) return <div className="max-w-3xl mx-auto px-8 py-20">Guide not found. <Link to="/blog" className="text-primary">Back to guides</Link></div>;

  return (
    <article className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14" data-testid="blog-post">
      <Link to="/blog" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="w-4 h-4" /> All guides</Link>
      <h1 className="font-display text-3xl sm:text-5xl tracking-tight mt-4 leading-tight">{post.title}</h1>
      <p className="text-muted-foreground mt-3">{post.excerpt}</p>
      <div className="rounded-3xl overflow-hidden aspect-[16/9] bg-muted mt-6">
        <img src={post.cover} alt={post.title} className="w-full h-full object-cover" />
      </div>
      <div className="prose prose-lg max-w-none mt-8 leading-relaxed [&_h2]:font-display [&_h2]:text-2xl [&_h2]:mt-8 [&_h2]:mb-3 [&_p]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mb-1"
           dangerouslySetInnerHTML={{ __html: post.body }} />
      <div className="mt-10 border-t pt-6">
        <Link to="/search" className="text-primary font-semibold">Search live hotels on BandbAir →</Link>
      </div>
    </article>
  );
}
