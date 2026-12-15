export interface BlogCategoryRecord {
  id: string;
  slug: string;
  name: string;
  description?: string;
  sort_order?: number;
}

export interface BlogTagRecord {
  id: string;
  slug: string;
  name: string;
}

export interface BlogPostBodyPayload {
  markdown?: string;
  featured_image_alt?: string;
  featured_image_caption?: string;
  author_role?: string;
}

export interface NormalizedBlogPost {
  id: string;
  slug: string;
  title: string;
  standfirst: string;
  body_markdown: string;
  featured_image_url: string | null;
  featured_image_alt: string;
  featured_image_caption: string;
  category_id: string | null;
  category: BlogCategoryRecord | null;
  tags: BlogTagRecord[];
  status: "draft" | "scheduled" | "published" | "archived";
  published_at: string | null;
  author_name: string;
  author_role: string;
  reading_time_minutes: number;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  is_featured: boolean;
  created_at?: string;
  updated_at?: string;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function estimateReadingTime(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function formatPostDate(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function normalizeBlogPost(row: any): NormalizedBlogPost {
  const bodyObj: BlogPostBodyPayload =
    row?.body && typeof row.body === "object" && !Array.isArray(row.body)
      ? row.body
      : {};

  const rawCategory = Array.isArray(row?.category)
    ? row.category[0] ?? null
    : row?.category ?? null;

  const rawTags: BlogTagRecord[] = Array.isArray(row?.post_tags)
    ? row.post_tags
        .map((pt: any) => (Array.isArray(pt?.tag) ? pt.tag[0] : pt?.tag))
        .filter(Boolean)
    : Array.isArray(row?.tags)
      ? row.tags.filter(Boolean)
      : [];

  const markdown =
    typeof bodyObj.markdown === "string"
      ? bodyObj.markdown
      : typeof row?.body_markdown === "string"
        ? row.body_markdown
        : typeof row?.content === "string"
          ? row.content
          : "";

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    standfirst: row.standfirst ?? "",
    body_markdown: markdown,
    featured_image_url: row.featured_image_url ?? null,
    featured_image_alt:
      bodyObj.featured_image_alt ||
      row.featured_image_alt ||
      row.title ||
      "GradEdge article image",
    featured_image_caption:
      bodyObj.featured_image_caption || row.featured_image_caption || "",
    category_id: row.category_id ?? rawCategory?.id ?? null,
    category: rawCategory
      ? {
          id: rawCategory.id ?? row.category_id ?? "",
          slug: rawCategory.slug,
          name: rawCategory.name,
        }
      : null,
    tags: rawTags,
    status: row.status ?? "draft",
    published_at: row.published_at ?? null,
    author_name: row.author_name || "GradEdge Team",
    author_role: bodyObj.author_role || row.author_role || "Editorial Team",
    reading_time_minutes: row.reading_time_minutes ?? estimateReadingTime(markdown),
    seo_title: row.seo_title ?? null,
    seo_description: row.seo_description ?? null,
    canonical_url: row.canonical_url ?? null,
    is_featured: Boolean(row.is_featured),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

