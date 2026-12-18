import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildMetadata } from "@/lib/metadata";
import { createClient } from "@/lib/supabase/server";
import { PageBreadcrumb } from "@/components/marketing/page-components";
import { ShareLinks } from "@/components/marketing/ShareLinks";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { MarkdownRenderer } from "@/components/blog/markdown-renderer";
import {
  normalizeBlogPost,
  formatPostDate,
  type NormalizedBlogPost,
} from "@/lib/blog/helpers";

export const revalidate = 120;
export const dynamicParams = true;

export async function generateStaticParams() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("blog_posts")
      .select("slug")
      .eq("status", "published");
    return (data ?? []).map((p: { slug: string }) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  let title = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  let description = "Evidence-based research advice from GradEdge Academic Solutions.";

  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("blog_posts")
        .select("title, standfirst, seo_title, seo_description")
        .eq("slug", slug)
        .eq("status", "published")
        .single();
      if (data) {
        title = data.seo_title || data.title;
        description = data.seo_description || data.standfirst || data.title;
      }
    } catch {
      // Keep default
    }
  }

  return buildMetadata({
    title,
    description,
    path: `/blog/${slug}`,
  });
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let post: NormalizedBlogPost | null = null;
  let relatedPosts: NormalizedBlogPost[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const { data: pData } = await supabase
        .from("blog_posts")
        .select(`
          *,
          category:blog_categories(id, name, slug),
          post_tags:blog_post_tags(tag:blog_tags(id, name, slug))
        `)
        .eq("slug", slug)
        .eq("status", "published")
        .single();

      if (pData) {
        post = normalizeBlogPost(pData);
        if (post.category_id) {
          const { data: rData } = await supabase
            .from("blog_posts")
            .select("*, category:blog_categories(id, name, slug)")
            .eq("status", "published")
            .eq("category_id", post.category_id)
            .neq("slug", slug)
            .order("published_at", { ascending: false })
            .limit(3);
          relatedPosts = (rData ?? []).map(normalizeBlogPost);
        }
      }
    } catch {
      post = null;
    }
  }

  if (!post) {
    notFound();
  }

  const categoryName = post.category?.name ?? "Research Methods";
  const categorySlug = post.category?.slug ?? "";

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.standfirst,
    image: post.featured_image_url || undefined,
    author: {
      "@type": "Organization",
      name: post.author_name,
    },
    publisher: {
      "@type": "Organization",
      name: "GradEdge Academic Solutions",
    },
    datePublished: post.published_at,
    url: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://gradedge.com"}/blog/${post.slug}`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd).replace(/</g, "\\u003c") }}
      />

      <PageBreadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
          ...(categorySlug
            ? [{ label: categoryName, href: `/blog/category/${categorySlug}` }]
            : [{ label: categoryName }]),
          { label: post.title.length > 36 ? `${post.title.slice(0, 36)}...` : post.title },
        ]}
      />

      <article className="site-container py-10 md:py-16 max-w-3xl">
        {/* Article header */}
        <header className="space-y-4 pb-6 border-b border-tone-rule">
          {categorySlug ? (
            <Link
              href={`/blog/category/${categorySlug}`}
              className="type-micro text-gold hover:underline inline-block"
            >
              {categoryName}
            </Link>
          ) : (
            <span className="type-micro text-gold">{categoryName}</span>
          )}

          <h1 className="type-h1 text-tone-heading leading-tight">{post.title}</h1>

          {post.standfirst && (
            <p className="type-lead text-tone-muted leading-relaxed">
              {post.standfirst}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-tone-muted">
            <span className="font-semibold text-tone-heading">{post.author_name}</span>
            {post.author_role && (
              <>
                <span>&bull;</span>
                <span>{post.author_role}</span>
              </>
            )}
            {post.published_at && (
              <>
                <span>&bull;</span>
                <span>{formatPostDate(post.published_at)}</span>
              </>
            )}
            <span>&bull;</span>
            <span>{post.reading_time_minutes} min read</span>
          </div>
        </header>

        {/* Featured Image */}
        {post.featured_image_url && (
          <div className="my-8">
            <Photo
              src={post.featured_image_url}
              alt={post.featured_image_alt}
              aspectRatio="16:9"
              caption={post.featured_image_caption || undefined}
              priority
            />
          </div>
        )}

        {/* Share links */}
        <ShareLinks
          title={post.title}
          url={`${process.env.NEXT_PUBLIC_SITE_URL ?? "https://gradedge.com"}/blog/${post.slug}`}
        />

        {/* Body content */}
        <div className="py-8">
          <MarkdownRenderer content={post.body_markdown} />
        </div>

        {/* Tags */}
        {post.tags.length > 0 && (
          <div className="pt-6 border-t border-tone-rule flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-tone-muted mr-1">Topics:</span>
            {post.tags.map((tag) => (
              <Link
                key={tag.slug}
                href={`/blog/tag/${tag.slug}`}
                className="text-xs px-2.5 py-1 bg-paper border border-tone-rule rounded-[2px] text-tone-heading hover:border-navy transition-colors"
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        )}

        {/* Bottom CTA block */}
        <div className="mt-10 p-6 sm:p-8 bg-paper border border-tone-rule rounded-[4px] space-y-3">
          <h3 className="font-serif text-xl text-tone-heading font-semibold">
            Working on your dissertation or empirical manuscript?
          </h3>
          <p className="type-body text-tone-muted leading-relaxed">
            GradEdge provides one-on-one developmental coaching and chapter reviews from discipline-matched mentors. Schedule a free 20-minute call to discuss your research bottlenecks.
          </p>
          <div className="pt-2">
            <Button variant="accent" size="md" href="/book">
              Book a free consultation
            </Button>
          </div>
        </div>

        {/* Related posts */}
        {relatedPosts.length > 0 && (
          <div className="mt-14 pt-8 border-t border-tone-rule space-y-6">
            <h3 className="type-h3 text-tone-heading">Related reading</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedPosts.map((r) => (
                <Link
                  key={r.slug}
                  href={`/blog/${r.slug}`}
                  className="p-4 bg-white border border-tone-rule rounded-[4px] space-y-2 group hover:border-navy transition-colors"
                >
                  <p className="font-serif text-sm font-semibold text-tone-heading group-hover:text-navy">
                    {r.title}
                  </p>
                  {r.standfirst && (
                    <p className="text-xs text-tone-muted line-clamp-2 leading-relaxed">
                      {r.standfirst}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}
      </article>
    </>
  );
}
