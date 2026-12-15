import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { slugify } from "@/lib/blog/helpers";

export async function GET() {
  try {
    await requireRole("admin");
    const supabase = createServiceRoleClient();

    const [catsRes, postsRes] = await Promise.all([
      supabase
        .from("blog_categories")
        .select("id, slug, name, description, sort_order")
        .order("sort_order", { ascending: true }),
      supabase.from("blog_posts").select("id, category_id"),
    ]);

    if (catsRes.error) {
      return NextResponse.json({ error: catsRes.error.message }, { status: 500 });
    }

    const counts: Record<string, number> = {};
    for (const p of postsRes.data ?? []) {
      if (p.category_id) counts[p.category_id] = (counts[p.category_id] ?? 0) + 1;
    }

    const categories = (catsRes.data ?? []).map((c: any) => ({
      ...c,
      post_count: counts[c.id] ?? 0,
    }));

    return NextResponse.json({ categories });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to load categories" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requireRole("admin");
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();
    const slug = slugify(String(body.slug ?? name));
    const sortOrder = Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 10;

    if (name.length < 2 || !slug) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }

    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("blog_categories")
      .insert({ name, slug, description, sort_order: sortOrder })
      .select("id, slug, name, description, sort_order")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath("/blog");
    return NextResponse.json({ category: { ...data, post_count: 0 } }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to create category" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireRole("admin");
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Category ID is required" }, { status: 400 });
    }

    const supabase = createServiceRoleClient();
    const { error } = await supabase.from("blog_categories").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath("/blog");
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to delete category" }, { status: 500 });
  }
}
