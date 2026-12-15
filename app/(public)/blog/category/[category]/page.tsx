import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata } from "@/lib/metadata";
import { createClient } from "@/lib/supabase/server";
import {
  PageBreadcrumb,
  PublicEmptyState,
} from "@/components/marketing/page-components";
import { Photo } from "@/components/ui/photo";
import {
  normalizeBlogPost,
  formatPostDate,
  type NormalizedBlogPost,
  type BlogCategoryRecord,
} from "@/lib/blog/helpers";

export const revalidate = 120;
export const dynamicParams = true;

export async function generateStaticParams() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("blog_categories").select("slug");
    return (data ?? []).map((c: { slug: string }) => ({ category: c.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const name = category.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return buildMetadata({
    title: `${name} — Research Articles`,
    description: `Articles and guidance on ${name.toLowerCase()} from the GradEdge academic team.`,
    path: `/blog/category/${category}`,
  });
}

export default async function BlogCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;

  let categoryName = category.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  let categoryDescription = `Explore our methodological insights, structural critiques, and academic advice categorized under ${categoryName.toLowerCase()}.`;
  let posts: NormalizedBlogPost[] = [];
  let allCategories: BlogCategoryRecord[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const [catRes, allCatsRes] = await Promise.all([
        supabase
          .from("blog_categories")
          .select("id, name, description")
          .eq("slug", category)
          .single(),
        supabase
          .from("blog_categories")
          .select("id, slug, name, sort_order")
          .order("sort_order", { ascending: true }),
      ]);

      allCategories = (allCatsRes.data ?? []) as BlogCategoryRecord[];

      if (catRes.data) {
        categoryName = catRes.data.name;
        if (catRes.data.description) categoryDescription = catRes.data.description;

        const { data: pData } = await supabase
          .from("blog_posts")
          .select("*, category:blog_categories(id, name, slug)")
          .eq("category_id", catRes.data.id)
          .eq("status", "published")
          .order("published_at", { ascending: false });

        posts = (pData ?? []).map(normalizeBlogPost);
      }
    } catch {
      posts = [];
    }
  }

  return (
    <>
      <PageBreadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
          { label: categoryName },
        ]}
      />

      <section className="border-b border-tone-rule bg-paper">
        <div className="site-container max-w-5xl py-10 md:py-14 space-y-5">
          <span className="type-micro text-gold uppercase tracking-widest">Category Archive</span>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-tone-heading">
            {categoryName}
          </h1>
          <p className="text-sm sm:text-base text-tone-muted max-w-2xl leading-relaxed">
            {categoryDescription}
          </p>

          {allCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Link
                href="/blog"
                className="text-xs px-3 py-1.5 bg-white border border-tone-rule hover:border-navy text-tone-muted hover:text-navy rounded-[2px]"
              >
                All Articles
              </Link>
              {allCategories.map((c) => (
                <Link
                  key={c.slug}
                  href={`/blog/category/${c.slug}`}
                  className={`text-xs px-3 py-1.5 rounded-[2px] transition-colors ${
                    c.slug === category
                      ? "bg-navy text-white font-medium"
                      : "bg-white border border-tone-rule hover:border-navy text-tone-muted hover:text-navy"
                  }`}
                >
                  {c.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="site-container max-w-5xl py-10 md:py-14">
        {posts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((post) => (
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
                    <span className="type-micro text-gold">{categoryName}</span>
                    <h2 className="font-serif text-lg font-medium text-tone-heading group-hover:text-navy transition-colors leading-snug">
                      {post.title}
                    </h2>
                    {post.standfirst && (
                      <p className="text-xs text-tone-muted line-clamp-3 leading-relaxed">
                        {post.standfirst}
                      </p>
                    )}
                  </div>
                  <div className="pt-3 border-t border-tone-rule/60 flex items-center justify-between text-[11px] text-tone-muted">
                    <span>{post.published_at ? formatPostDate(post.published_at) : post.author_name}</span>
                    <span>{post.reading_time_minutes} min read</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <PublicEmptyState
            heading={`No articles currently in ${categoryName}`}
            body="We are authoring new articles for this category. Check back soon or browse our full blog archive."
            cta={{ label: "View all articles", href: "/blog" }}
          />
        )}
      </div>
    </>
  );
}
