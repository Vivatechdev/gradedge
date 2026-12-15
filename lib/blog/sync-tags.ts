import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { slugify } from "@/lib/blog/helpers";

export async function syncPostTags(postId: string, rawTags: string[]): Promise<void> {
  const supabase = createServiceRoleClient();
  const cleanTags = Array.from(
    new Set(
      rawTags
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && t.length <= 50)
    )
  );

  // Clear existing post_tags
  await supabase.from("blog_post_tags").delete().eq("post_id", postId);

  if (cleanTags.length === 0) return;

  const tagIds: string[] = [];
  for (const name of cleanTags) {
    const slug = slugify(name);
    if (!slug) continue;

    const { data: existing } = await supabase
      .from("blog_tags")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();

    if (existing?.id) {
      tagIds.push(existing.id);
    } else {
      const { data: created } = await supabase
        .from("blog_tags")
        .insert({ slug, name })
        .select("id")
        .single();
      if (created?.id) tagIds.push(created.id);
    }
  }

  if (tagIds.length > 0) {
    await supabase.from("blog_post_tags").insert(
      tagIds.map((tag_id) => ({ post_id: postId, tag_id }))
    );
  }
}

