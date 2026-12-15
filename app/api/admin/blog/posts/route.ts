import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { BlogPostSchema } from "@/lib/validators";
import { normalizeBlogPost, slugify, estimateReadingTime } from "@/lib/blog/helpers";
import { syncPostTags } from "@/lib/blog/sync-tags";

export async function GET() {
  try {
    await requireRole("admin");
    const supabase = createServiceRoleClient();

    const [postsRes, catsRes] = await Promise.all([
      supabase
        .from("blog_posts")
        .select(`
          *,
          category:blog_categories(id, slug, name),
          post_tags:blog_post_tags(tag:blog_tags(id, slug, name))
        `)
        .order("updated_at", { ascending: false }),
      supabase
        .from("blog_categories")
        .select("id, slug, name, description, sort_order")
        .order("sort_order", { ascending: true }),
    ]);

    if (postsRes.error) {
      return NextResponse.json({ error: postsRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      posts: (postsRes.data ?? []).map(normalizeBlogPost),
      categories: catsRes.data ?? [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Unauthorized" },
      { status: error.message?.includes("Forbidden") ? 403 : 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireRole("admin");
    const raw = await req.json();
    const parsed = BlogPostSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid article payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const supabase = createServiceRoleClient();

    const finalSlug = slugify(data.slug || data.title);
    if (!finalSlug) {
      return NextResponse.json({ error: "A valid URL slug is required" }, { status: 400 });
    }

    // Ensure unique slug
    const { data: existingSlug } = await supabase
      .from("blog_posts")
      .select("id")
      .eq("slug", finalSlug)
      .maybeSingle();

    const uniqueSlug = existingSlug
      ? `${finalSlug}-${Date.now().toString(36).slice(-4)}`
      : finalSlug;

    const publishedAt =
      data.status === "published"
        ? data.published_at || new Date().toISOString()
        : data.status === "scheduled" && data.published_at
          ? data.published_at
          : null;

    const bodyPayload = {
      markdown: data.body_markdown,
      featured_image_alt: data.featured_image_alt,
      featured_image_caption: data.featured_image_caption || "",
      author_role: data.author_role || "GradEdge Editorial Team",
    };

    // If marked featured, unfeature other posts so only one lead post is featured
    if (data.is_featured) {
      await supabase.from("blog_posts").update({ is_featured: false }).eq("is_featured", true);
    }

    const { data: created, error } = await supabase
      .from("blog_posts")
      .insert({
        slug: uniqueSlug,
        title: data.title.trim(),
        standfirst: data.standfirst.trim(),
        body: bodyPayload,
        featured_image_url: data.featured_image?.trim() || null,
        category_id: data.category_id || null,
        status: data.status,
        published_at: publishedAt,
        author_name: data.author_name?.trim() || "GradEdge Team",
        reading_time_minutes: data.reading_time_minutes || estimateReadingTime(data.body_markdown),
        seo_title: data.seo_title?.trim() || null,
        seo_description: data.seo_description?.trim() || null,
        canonical_url: data.canonical_url?.trim() || null,
        is_featured: Boolean(data.is_featured),
      })
      .select(`
        *,
        category:blog_categories(id, slug, name)
      `)
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (data.tags && data.tags.length > 0) {
      await syncPostTags(created.id, data.tags);
    }

    await supabase.from("blog_revisions").insert({
      post_id: created.id,
      body: bodyPayload,
      edited_by: user?.id ?? null,
    });

    revalidatePath("/blog");
    revalidatePath(`/blog/${created.slug}`);
    revalidatePath("/blog/rss.xml");

    return NextResponse.json({ post: normalizeBlogPost(created) }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to create article" },
      { status: 500 }
    );
  }
}

