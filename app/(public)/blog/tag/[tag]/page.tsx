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
} from "@/lib/blog/helpers";

export const revalidate = 120;
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tag: string }>;
}): Promise<Metadata> {
  const { tag } = await params;
  const tagName = decodeURIComponent(tag).replace(/-/g, " ");
  return buildMetadata({
    title: `Articles tagged with #${tagName}`,
    description: `Research guides and blog posts tagged with #${tagName}.`,
    path: `/blog/tag/${tag}`,
  });
}

export default async function BlogTagPage({
  params,
}: {
  params: Promise<{ tag: string }>;
}) {
  const { tag } = await params;
  const decodedTag = decodeURIComponent(tag);

  let tagName = decodedTag.replace(/-/g, " ");
  let posts: NormalizedBlogPost[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const { data: tagRow } = await supabase
        .from("blog_tags")
        .select("id, name, slug")
        .eq("slug", decodedTag)
        .maybeSingle();

      if (tagRow?.id) {
        tagName = tagRow.name;
        const { data: ptRows } = await supabase
          .from("blog_post_tags")
          .select("post_id")
          .eq("tag_id", tagRow.id);

        const postIds = (ptRows ?? []).map((r: { post_id: string }) => r.post_id);
        if (postIds.length > 0) {
          const { data: pData } = await supabase
            .from("blog_posts")
            .select("*, category:blog_categories(id, name, slug)")
            .in("id", postIds)
            .eq("status", "published")
            .order("published_at", { ascending: false });
          posts = (pData ?? []).map(normalizeBlogPost);
        }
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
          { label: `#${tagName}` },
        ]}
      />

      <section className="border-b border-tone-rule bg-paper">
        <div className="site-container max-w-5xl py-10 md:py-14 space-y-3">
          <span className="type-micro text-gold uppercase tracking-widest">Topic Tag</span>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-tone-heading">
            Articles tagged #{tagName}
          </h1>
          <p className="text-sm text-tone-muted max-w-2xl">
            Published articles and research methods guides indexed under #{tagName}.
          </p>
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
                    <span className="type-micro text-gold">
                      {post.category?.name ?? "Research Methods"}
                    </span>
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
            heading={`No articles currently tagged with #${tagName}`}
            body="Check back soon as we publish more guides or browse the full GradEdge Journal."
            cta={{ label: "View all articles", href: "/blog" }}
          />
        )}
      </div>
    </>
  );
}
