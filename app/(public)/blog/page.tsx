import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata } from "@/lib/metadata";
import { createClient } from "@/lib/supabase/server";
import {
  PageBreadcrumb,
  PublicEmptyState,
  ArrowRight,
} from "@/components/marketing/page-components";
import { SectionLabel } from "@/components/ui/editorial";
import { NewsletterForm } from "@/components/marketing/NewsletterForm";
import { Photo } from "@/components/ui/photo";
import {
  normalizeBlogPost,
  formatPostDate,
  type NormalizedBlogPost,
  type BlogCategoryRecord,
} from "@/lib/blog/helpers";
import { Search, Rss } from "lucide-react";

export const revalidate = 120;

export const metadata: Metadata = buildMetadata({
  title: "The GradEdge Journal — Research Methods, Academic Writing and Thesis Guidance",
  description:
    "Evidence-based guidance on research methodology, academic writing, data analysis, literature reviews, publishing and postgraduate research.",
  path: "/blog",
});

export default async function BlogIndexPage() {
  let allPosts: NormalizedBlogPost[] = [];
  let categories: BlogCategoryRecord[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const [pRes, cRes] = await Promise.all([
        supabase
          .from("blog_posts")
          .select(`
            *,
            category:blog_categories(id, name, slug),
            post_tags:blog_post_tags(tag:blog_tags(id, name, slug))
          `)
          .eq("status", "published")
          .order("is_featured", { ascending: false })
          .order("published_at", { ascending: false })
          .limit(24),
        supabase
          .from("blog_categories")
          .select("id, slug, name, sort_order")
          .order("sort_order", { ascending: true }),
      ]);

      allPosts = (pRes.data ?? []).map(normalizeBlogPost);
      categories = (cRes.data ?? []) as BlogCategoryRecord[];
    } catch {
      allPosts = [];
    }
  }

  const featuredPost =
    allPosts.find((p) => p.is_featured) ?? allPosts[0] ?? null;
  const gridPosts = featuredPost
    ? allPosts.filter((p) => p.id !== featuredPost.id)
    : [];

  return (
    <>
      <PageBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Blog" }]} />

      {/* Compact Editorial Masthead (no oversized hero banner) */}
      <section className="border-b border-tone-rule bg-paper">
        <div className="site-container max-w-5xl py-10 md:py-14 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="type-micro text-gold uppercase tracking-widest">
                Academic Journal &amp; Field Guides
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-medium text-tone-heading tracking-tight leading-tight">
                Writing on research, methodology, and the craft of the thesis.
              </h1>
              <p className="text-sm sm:text-base text-tone-muted leading-relaxed">
                Evidence-based essays and practical guides authored by our multidisciplinary academic team.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <form action="/blog/search" method="GET" className="relative flex-1 md:w-64">
                <Search className="w-4 h-4 text-tone-muted absolute left-3 top-2.5" />
                <input
                  type="search"
                  name="q"
                  placeholder="Search articles..."
                  className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-tone-rule rounded-[2px] text-tone-heading focus:outline-none focus:border-navy"
                />
              </form>
              <Link
                href="/blog/rss.xml"
                aria-label="RSS Feed"
                title="Subscribe via RSS"
                className="h-9 px-3 inline-flex items-center justify-center bg-white border border-tone-rule rounded-[2px] text-tone-muted hover:text-navy hover:border-navy transition-colors"
              >
                <Rss className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Category Filter Strip */}
          {categories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Link
                href="/blog"
                className="text-xs px-3 py-1.5 bg-navy text-white rounded-[2px] font-medium"
              >
                All Articles
              </Link>
              {categories.map((c) => (
                <Link
                  key={c.slug}
                  href={`/blog/category/${c.slug}`}
                  className="text-xs px-3 py-1.5 bg-white border border-tone-rule hover:border-navy text-tone-muted hover:text-navy transition-colors rounded-[2px]"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="site-container max-w-5xl py-10 md:py-14 space-y-14">
        {/* Featured / Lead Article */}
        {featuredPost && (
          <section>
            <Link
              href={`/blog/${featuredPost.slug}`}
              className="group grid grid-cols-1 md:grid-cols-12 bg-white border border-tone-rule rounded-[4px] overflow-hidden hover:border-navy transition-colors shadow-2xs"
            >
              {featuredPost.featured_image_url && (
                <div className="md:col-span-6 bg-paper">
                  <Photo
                    src={featuredPost.featured_image_url}
                    alt={featuredPost.featured_image_alt}
                    aspectRatio="16:9"
                    className="h-full"
                  />
                </div>
              )}
              <div className={`${featuredPost.featured_image_url ? "md:col-span-6" : "md:col-span-12"} p-6 sm:p-8 flex flex-col justify-between space-y-4`}>
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-gold">
                    <span>Featured</span>
                    {featuredPost.category && (
                      <>
                        <span>&bull;</span>
                        <span>{featuredPost.category.name}</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-medium text-tone-heading group-hover:text-navy transition-colors leading-snug">
                    {featuredPost.title}
                  </h2>
                  {featuredPost.standfirst && (
                    <p className="text-sm text-tone-muted leading-relaxed line-clamp-3">
                      {featuredPost.standfirst}
                    </p>
                  )}
                </div>
                <div className="pt-4 border-t border-tone-rule/60 flex items-center justify-between text-xs text-tone-muted">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-tone-heading">{featuredPost.author_name}</span>
                    {featuredPost.published_at && (
                      <>
                        <span>&bull;</span>
                        <span>{formatPostDate(featuredPost.published_at)}</span>
                      </>
                    )}
                    <span>&bull;</span>
                    <span>{featuredPost.reading_time_minutes} min read</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-navy font-medium group-hover:text-gold transition-colors">
                    <span>Read</span>
                    <ArrowRight />
                  </span>
                </div>
              </div>
            </Link>
          </section>
        )}

        {/* Latest Articles Grid */}
        {gridPosts.length > 0 ? (
          <section className="space-y-6">
            <SectionLabel number={1} label="Latest Articles" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {gridPosts.map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="group flex flex-col bg-white border border-tone-rule rounded-[4px] overflow-hidden hover:border-navy transition-colors"
                >
                  {post.featured_image_url && (
                    <Photo
                      src={post.featured_image_url}
                      alt={post.featured_image_alt}
                      aspectRatio="16:9"
                    />
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <span className="type-micro text-gold">
                        {post.category?.name ?? "Research Methods"}
                      </span>
                      <h3 className="font-serif text-lg font-medium text-tone-heading group-hover:text-navy transition-colors leading-snug">
                        {post.title}
                      </h3>
                      {post.standfirst && (
                        <p className="text-xs text-tone-muted line-clamp-3 leading-relaxed">
                          {post.standfirst}
                        </p>
                      )}
                    </div>
                    <div className="pt-3 border-t border-tone-rule/60 flex items-center justify-between text-[11px] text-tone-muted">
                      <span>
                        {post.published_at ? formatPostDate(post.published_at) : post.author_name}
                      </span>
                      <span>{post.reading_time_minutes} min read</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : (
          !featuredPost && (
            <PublicEmptyState
              heading="No published articles yet"
              body="Our editorial desk is preparing new methodological guides and scholarly essays. Subscribe below to receive new articles when they are published."
            />
          )
        )}

        {/* Newsletter Signup */}
        <div className="bg-paper border border-tone-rule p-6 sm:p-8 rounded-[4px] space-y-4">
          <SectionLabel number={2} label="The Research Briefing" />
          <h3 className="type-h3 text-tone-heading">Receive new articles in your inbox</h3>
          <p className="text-sm text-tone-muted max-w-lg leading-relaxed">
            Occasional dispatches on research methodology, statistical syntax, and thesis writing. No commercial promotions. Unsubscribe anytime.
          </p>
          <div className="max-w-md">
            <NewsletterForm />
          </div>
        </div>
      </div>
    </>
  );
}
