import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { BlogPostSchema } from "@/lib/validators";
import { normalizeBlogPost, slugify, estimateReadingTime } from "@/lib/blog/helpers";
import { syncPostTags } from "@/lib/blog/sync-tags";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole("admin");
    const { id } = await context.params;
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

    const { data: conflict } = await supabase
      .from("blog_posts")
      .select("id")
      .eq("slug", finalSlug)
      .neq("id", id)
      .maybeSingle();

    if (conflict) {
      return NextResponse.json(
        { error: `Slug "${finalSlug}" is already used by another article.` },
        { status: 409 }
      );
    }

    const publishedAt =
      data.status === "published"
        ? data.published_at || new Date().toISOString()
        : data.status === "scheduled" && data.published_at
          ? data.published_at
          : data.published_at ?? null;

    const bodyPayload = {
      markdown: data.body_markdown,
      featured_image_alt: data.featured_image_alt,
      featured_image_caption: data.featured_image_caption || "",
      author_role: data.author_role || "GradEdge Editorial Team",
    };

    if (data.is_featured) {
      await supabase
        .from("blog_posts")
        .update({ is_featured: false })
        .eq("is_featured", true)
        .neq("id", id);
    }

    const { data: updated, error } = await supabase
      .from("blog_posts")
      .update({
        slug: finalSlug,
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
      .eq("id", id)
      .select(`
        *,
        category:blog_categories(id, slug, name)
      `)
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await syncPostTags(id, data.tags ?? []);

    await supabase.from("blog_revisions").insert({
      post_id: id,
      body: bodyPayload,
      edited_by: user?.id ?? null,
    });

    const { data: tagRows } = await supabase
      .from("blog_post_tags")
      .select("tag:blog_tags(id, slug, name)")
      .eq("post_id", id);

    revalidatePath("/blog");
    revalidatePath(`/blog/${updated.slug}`);
    revalidatePath("/blog/rss.xml");

    return NextResponse.json({
      post: normalizeBlogPost({ ...updated, post_tags: tagRows ?? [] }),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update article" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole("admin");
    const { id } = await context.params;
    const supabase = createServiceRoleClient();

    const { data: existing } = await supabase
      .from("blog_posts")
      .select("slug")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase.from("blog_posts").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath("/blog");
    if (existing?.slug) revalidatePath(`/blog/${existing.slug}`);
    revalidatePath("/blog/rss.xml");

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to delete article" },
      { status: 500 }
    );
  }
}

