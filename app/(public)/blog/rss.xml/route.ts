import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const revalidate = 600;

export async function GET() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://gradedge.com";
  let items: { title: string; slug: string; description: string; published_at: string }[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("blog_posts")
        .select("title, slug, standfirst, published_at")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(25);

      items = (data ?? []).map((d: any) => ({
        title: d.title,
        slug: d.slug,
        description: d.standfirst ?? d.title,
        published_at: d.published_at ?? new Date().toISOString(),
      }));
    } catch {
      items = [];
    }
  }

  const rssFeed = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>GradEdge Blog — Research Methods and Dissertation Guidance</title>
    <link>${siteUrl}/blog</link>
    <description>Evidence-based coaching, statistical syntax, and thesis writing guidance for graduate researchers.</description>
    <language>en</language>
    <atom:link href="${siteUrl}/blog/rss.xml" rel="self" type="application/rss+xml" />
    ${items
      .map(
        (item) => `
    <item>
      <title><![CDATA[${item.title}]]></title>
      <link>${siteUrl}/blog/${item.slug}</link>
      <guid>${siteUrl}/blog/${item.slug}</guid>
      <pubDate>${new Date(item.published_at).toUTCString()}</pubDate>
      <description><![CDATA[${item.description}]]></description>
      <author>GradEdge Team</author>
    </item>`
      )
      .join("")}
  </channel>
</rss>`;

  return new NextResponse(rssFeed, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "s-maxage=600, stale-while-revalidate",
    },
  });
}
