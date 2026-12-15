"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Photo } from "@/components/ui/photo";
import { MarkdownRenderer } from "@/components/blog/markdown-renderer";
import {
  slugify,
  estimateReadingTime,
  formatPostDate,
  type NormalizedBlogPost,
} from "@/lib/blog/helpers";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  ExternalLink,
  Upload,
  Star,
  Eye,
  FileText,
  FolderOpen,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Sparkles,
} from "lucide-react";

interface CategoryWithCount {
  id: string;
  slug: string;
  name: string;
  description?: string;
  sort_order?: number;
  post_count?: number;
}

const PRESET_IMAGES = [
  { label: "Editorial Desk", url: "/images/blog/header.jpg" },
  { label: "Research Notes", url: "/images/blog/post-1.jpg" },
  { label: "Data & Methods", url: "/images/blog/post-2.jpg" },
  { label: "Academic Archive", url: "/images/blog/post-3.jpg" },
];

type WorkspaceView = "posts" | "editor" | "categories";

export default function AdminBlogCmsPage() {
  const [view, setView] = useState<WorkspaceView>("posts");
  const [posts, setPosts] = useState<NormalizedBlogPost[]>([]);
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Editor State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugLocked, setSlugLocked] = useState(false);
  const [editorTab, setEditorTab] = useState<"write" | "preview">("write");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [standfirst, setStandfirst] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [status, setStatus] = useState<"draft" | "scheduled" | "published" | "archived">("draft");
  const [publishedAt, setPublishedAt] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [authorName, setAuthorName] = useState("GradEdge Team");
  const [authorRole, setAuthorRole] = useState("GradEdge Editorial Team");
  const [readingTime, setReadingTime] = useState(5);
  const [featuredImage, setFeaturedImage] = useState("/images/blog/header.jpg");
  const [featuredImageAlt, setFeaturedImageAlt] = useState(
    "Academic research drafts, notebooks, and reference materials on desk"
  );
  const [featuredImageCaption, setFeaturedImageCaption] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");

  // Inline category creation
  const [showNewCatModal, setShowNewCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  async function loadCmsData() {
    setLoading(true);
    try {
      const [postsRes, catsRes] = await Promise.all([
        fetch("/api/admin/blog/posts"),
        fetch("/api/admin/blog/categories"),
      ]);
      if (postsRes.ok) {
        const d = await postsRes.json();
        setPosts(d.posts ?? []);
      }
      if (catsRes.ok) {
        const c = await catsRes.json();
        setCategories(c.categories ?? []);
      }
    } catch {
      setFeedback({ type: "error", text: "Failed to load CMS data from database." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCmsData();
  }, []);

  function resetEditor(defaultCatId?: string) {
    setEditingId(null);
    setSlugLocked(false);
    setEditorTab("write");
    setTitle("");
    setSlug("");
    setStandfirst("");
    setBodyMarkdown("");
    setCategoryId(defaultCatId ?? categories[0]?.id ?? "");
    setTagsInput("");
    setStatus("draft");
    setPublishedAt("");
    setIsFeatured(false);
    setAuthorName("GradEdge Team");
    setAuthorRole("GradEdge Editorial Team");
    setReadingTime(5);
    setFeaturedImage("/images/blog/header.jpg");
    setFeaturedImageAlt("Academic research drafts, notebooks, and reference materials on desk");
    setFeaturedImageCaption("");
    setSeoTitle("");
    setSeoDescription("");
    setCanonicalUrl("");
  }

  function openNewPost() {
    setFeedback(null);
    resetEditor(categories[0]?.id);
    setView("editor");
  }

  function openEditPost(post: NormalizedBlogPost) {
    setFeedback(null);
    setEditingId(post.id);
    setSlugLocked(true);
    setEditorTab("write");
    setTitle(post.title);
    setSlug(post.slug);
    setStandfirst(post.standfirst);
    setBodyMarkdown(post.body_markdown);
    setCategoryId(post.category_id ?? categories[0]?.id ?? "");
    setTagsInput(post.tags.map((t) => t.name).join(", "));
    setStatus(post.status);
    setPublishedAt(post.published_at ? post.published_at.slice(0, 16) : "");
    setIsFeatured(post.is_featured);
    setAuthorName(post.author_name);
    setAuthorRole(post.author_role);
    setReadingTime(post.reading_time_minutes);
    setFeaturedImage(post.featured_image_url || "/images/blog/header.jpg");
    setFeaturedImageAlt(post.featured_image_alt || post.title);
    setFeaturedImageCaption(post.featured_image_caption || "");
    setSeoTitle(post.seo_title || "");
    setSeoDescription(post.seo_description || "");
    setCanonicalUrl(post.canonical_url || "");
    setView("editor");
  }

  function handleTitleChange(val: string) {
    setTitle(val);
    if (!slugLocked && !editingId) {
      setSlug(slugify(val));
    }
  }

  function insertMarkdownSnippet(prefix: string, suffix = "", placeholder = "text") {
    const el = bodyTextareaRef.current;
    if (!el) {
      setBodyMarkdown((prev) => `${prev}${prev ? "\n\n" : ""}${prefix}${placeholder}${suffix}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = bodyMarkdown.slice(start, end) || placeholder;
    const next =
      bodyMarkdown.slice(0, start) + prefix + selected + suffix + bodyMarkdown.slice(end);
    setBodyMarkdown(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 10);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/blog/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Image upload failed" });
      } else {
        setFeaturedImage(data.url);
        setFeedback({ type: "success", text: "Image uploaded to blog media storage." });
      }
    } catch {
      setFeedback({ type: "error", text: "Network error uploading image." });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSavePost(overrideStatus?: "draft" | "scheduled" | "published" | "archived") {
    const targetStatus = overrideStatus ?? status;
    setSaving(true);
    setFeedback(null);

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      title,
      slug: slug || slugify(title),
      standfirst,
      body_markdown: bodyMarkdown,
      category_id: categoryId || null,
      featured_image: featuredImage,
      featured_image_alt: featuredImageAlt,
      featured_image_caption: featuredImageCaption,
      author_name: authorName,
      author_role: authorRole,
      reading_time_minutes: Number(readingTime) || estimateReadingTime(bodyMarkdown),
      status: targetStatus,
      published_at: publishedAt ? new Date(publishedAt).toISOString() : null,
      is_featured: isFeatured,
      tags,
      seo_title: seoTitle || null,
      seo_description: seoDescription || null,
      canonical_url: canonicalUrl || null,
    };

    try {
      const url = editingId
        ? `/api/admin/blog/posts/${editingId}`
        : "/api/admin/blog/posts";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to save article." });
        return;
      }

      setStatus(targetStatus);
      setEditingId(data.post.id);
      setSlug(data.post.slug);
      setSlugLocked(true);
      setFeedback({
        type: "success",
        text:
          targetStatus === "published"
            ? `Article "${data.post.title}" published live.`
            : `Article "${data.post.title}" saved as ${targetStatus}.`,
      });
      await loadCmsData();
    } catch {
      setFeedback({ type: "error", text: "Unexpected error saving article." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePost(post: NormalizedBlogPost) {
    if (!confirm(`Delete "${post.title}" permanently?`)) return;
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/blog/posts/${post.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        setFeedback({ type: "error", text: d.error || "Failed to delete article." });
        return;
      }
      setFeedback({ type: "success", text: `Deleted "${post.title}".` });
      await loadCmsData();
    } catch {
      setFeedback({ type: "error", text: "Failed to delete article." });
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setCreatingCat(true);
    try {
      const res = await fetch("/api/admin/blog/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatName.trim(), description: newCatDesc.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to create category." });
      } else {
        setCategories((prev) => [...prev, data.category]);
        if (view === "editor") setCategoryId(data.category.id);
        setNewCatName("");
        setNewCatDesc("");
        setShowNewCatModal(false);
        setFeedback({ type: "success", text: `Category "${data.category.name}" created.` });
      }
    } finally {
      setCreatingCat(false);
    }
  }

  async function handleDeleteCategory(cat: CategoryWithCount) {
    if (!confirm(`Delete category "${cat.name}"? Posts in this category will become uncategorized.`)) return;
    const res = await fetch(`/api/admin/blog/categories?id=${cat.id}`, { method: "DELETE" });
    if (res.ok) {
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      setFeedback({ type: "success", text: `Category "${cat.name}" deleted.` });
    }
  }

  const filteredPosts = posts.filter((p) => {
    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      (p.category?.name ?? "").toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const publishedCount = posts.filter((p) => p.status === "published").length;
  const draftCount = posts.filter((p) => p.status === "draft").length;

  return (
    <DashboardShell role="admin" title="Editorial Blog CMS">
      <div className="space-y-6 max-w-6xl">
        {/* Header Bar */}
        <div className="border-b border-tone-rule pb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-gold">
              Editorial CMS
            </span>
            <h2 className="text-2xl font-serif text-tone-heading mt-1">
              GradEdge Journal &amp; Publishing Desk
            </h2>
            <p className="text-xs text-tone-muted mt-1">
              Create, categorize, upload cover media, and publish articles directly to the public blog.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Link
              href="/blog"
              target="_blank"
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 border border-tone-rule bg-white hover:border-navy rounded-[2px] text-tone-heading"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Public Blog</span>
            </Link>
            <Button variant="accent" size="sm" onClick={openNewPost}>
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              New Article
            </Button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-tone-rule pb-3">
          <button
            type="button"
            onClick={() => setView("posts")}
            className={`px-3.5 py-2 text-xs font-medium rounded-[2px] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              view === "posts"
                ? "bg-navy text-white"
                : "bg-paper text-tone-muted hover:text-navy border border-tone-rule"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>All Articles ({posts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setView("editor")}
            className={`px-3.5 py-2 text-xs font-medium rounded-[2px] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              view === "editor"
                ? "bg-navy text-white"
                : "bg-paper text-tone-muted hover:text-navy border border-tone-rule"
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{editingId ? "Edit Article" : "Article Composer"}</span>
          </button>
          <button
            type="button"
            onClick={() => setView("categories")}
            className={`px-3.5 py-2 text-xs font-medium rounded-[2px] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              view === "categories"
                ? "bg-navy text-white"
                : "bg-paper text-tone-muted hover:text-navy border border-tone-rule"
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Categories ({categories.length})</span>
          </button>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`p-3.5 rounded-[2px] border text-xs flex items-center gap-2 ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-red-50 border-red-200 text-red-900"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* VIEW 1: POSTS LIST */}
        {view === "posts" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card background="white">
                <CardContent className="p-4">
                  <span className="text-[11px] uppercase tracking-wider text-tone-muted">Total Articles</span>
                  <div className="text-2xl font-serif font-semibold text-tone-heading mt-1">{posts.length}</div>
                </CardContent>
              </Card>
              <Card background="white">
                <CardContent className="p-4">
                  <span className="text-[11px] uppercase tracking-wider text-tone-muted">Published Live</span>
                  <div className="text-2xl font-serif font-semibold text-emerald-700 mt-1">{publishedCount}</div>
                </CardContent>
              </Card>
              <Card background="white">
                <CardContent className="p-4">
                  <span className="text-[11px] uppercase tracking-wider text-tone-muted">Drafts</span>
                  <div className="text-2xl font-serif font-semibold text-amber-700 mt-1">{draftCount}</div>
                </CardContent>
              </Card>
              <Card background="white">
                <CardContent className="p-4">
                  <span className="text-[11px] uppercase tracking-wider text-tone-muted">Categories</span>
                  <div className="text-2xl font-serif font-semibold text-navy mt-1">{categories.length}</div>
                </CardContent>
              </Card>
            </div>

            <div className="bg-white border border-tone-rule rounded-[4px] overflow-hidden">
              <div className="p-4 border-b border-tone-rule bg-paper/40 flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search title, slug, or category..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-tone-rule rounded-[2px] focus:outline-none focus:border-gold"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["all", "published", "draft", "scheduled", "archived"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1.5 text-[11px] font-medium rounded-[2px] capitalize cursor-pointer ${
                        statusFilter === st
                          ? "bg-navy text-white"
                          : "bg-white border border-tone-rule text-tone-muted hover:text-navy"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="p-10 text-center text-xs text-tone-muted flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading articles...</span>
                </div>
              ) : filteredPosts.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="font-serif text-base text-tone-heading">No articles found</p>
                  <p className="text-xs text-tone-muted max-w-md mx-auto">
                    Publish your first research article or methodological guide to populate the public GradEdge Journal.
                  </p>
                  <Button variant="accent" size="sm" onClick={openNewPost}>
                    <Plus className="w-3.5 h-3.5 mr-1.5" />
                    Write First Article
                  </Button>
                </div>
              ) : (
                <>
                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-tone-rule">
                    {filteredPosts.map((post) => (
                      <div key={post.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              {post.is_featured && (
                                <Star className="w-3.5 h-3.5 text-gold fill-gold shrink-0" />
                              )}
                              <span className="text-[11px] font-semibold text-gold uppercase">
                                {post.category?.name ?? "Uncategorized"}
                              </span>
                            </div>
                            <h3 className="font-serif text-sm font-semibold text-tone-heading">
                              {post.title}
                            </h3>
                            <p className="font-mono text-[10px] text-stone-400">/{post.slug}</p>
                          </div>
                          <Badge
                            variant={
                              post.status === "published"
                                ? "success"
                                : post.status === "draft"
                                  ? "warning"
                                  : "default"
                            }
                          >
                            {post.status}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-stone-500">
                          <span>{post.author_name}</span>
                          <span>{post.reading_time_minutes} min read</span>
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-tone-rule/60">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1"
                            onClick={() => openEditPost(post)}
                          >
                            <Edit3 className="w-3.5 h-3.5 mr-1" />
                            Edit
                          </Button>
                          {post.status === "published" && (
                            <Link
                              href={`/blog/${post.slug}`}
                              target="_blank"
                              className="px-3 py-1.5 text-xs border border-tone-rule rounded-[2px] text-navy hover:bg-paper"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post)}
                            className="px-3 py-1.5 text-xs border border-red-200 text-red-700 rounded-[2px] hover:bg-red-50 cursor-pointer"
                            aria-label="Delete article"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs font-sans">
                      <thead className="bg-paper border-b border-tone-rule text-[11px] uppercase tracking-wider text-tone-muted font-semibold">
                        <tr>
                          <th className="py-3 px-4">Article</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-tone-rule">
                        {filteredPosts.map((post) => (
                          <tr key={post.id} className="hover:bg-paper/40 transition-colors">
                            <td className="py-3.5 px-4 max-w-md">
                              <div className="flex items-center gap-2">
                                {post.is_featured && (
                                  <Star className="w-3.5 h-3.5 text-gold fill-gold shrink-0" />
                                )}
                                <span className="font-serif text-sm font-semibold text-tone-heading line-clamp-1">
                                  {post.title}
                                </span>
                              </div>
                              <div className="font-mono text-[10px] text-stone-400 mt-0.5">
                                /blog/{post.slug} &bull; {post.reading_time_minutes} min read
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="text-xs text-navy font-medium">
                                {post.category?.name ?? "Uncategorized"}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <Badge
                                variant={
                                  post.status === "published"
                                    ? "success"
                                    : post.status === "draft"
                                      ? "warning"
                                      : "default"
                                }
                              >
                                {post.status}
                              </Badge>
                            </td>
                            <td className="py-3.5 px-4 text-stone-500">
                              {formatPostDate(post.published_at || post.updated_at)}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Button variant="outline" size="sm" onClick={() => openEditPost(post)}>
                                  Edit
                                </Button>
                                {post.status === "published" && (
                                  <Link
                                    href={`/blog/${post.slug}`}
                                    target="_blank"
                                    className="p-1.5 border border-tone-rule rounded-[2px] text-navy hover:bg-paper"
                                    title="View live article"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </Link>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeletePost(post)}
                                  className="p-1.5 border border-red-200 rounded-[2px] text-red-700 hover:bg-red-50 cursor-pointer"
                                  title="Delete article"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: ARTICLE EDITOR */}
        {view === "editor" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setView("posts")}
                className="inline-flex items-center gap-1.5 text-xs text-tone-muted hover:text-navy cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to All Articles</span>
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={() => handleSavePost("draft")}
                >
                  {saving ? "Saving..." : "Save Draft"}
                </Button>
                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  disabled={saving}
                  onClick={() => handleSavePost("published")}
                >
                  {saving ? "Publishing..." : editingId && status === "published" ? "Update Live" : "Publish Now"}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Main Content Column */}
              <div className="lg:col-span-8 space-y-6">
                <Card background="white">
                  <CardHeader>
                    <CardTitle className="text-base font-serif text-tone-heading">
                      Article Content
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div>
                      <label htmlFor="cms-title" className="block font-medium text-tone-heading mb-1">
                        Article Title *
                      </label>
                      <input
                        id="cms-title"
                        value={title}
                        onChange={(e) => handleTitleChange(e.target.value)}
                        placeholder="e.g. Structural Equation Modeling in R: Five Diagnostic Tests"
                        className="w-full px-3 py-2.5 text-sm font-serif border border-tone-rule rounded-[2px] bg-paper text-tone-heading focus:outline-none focus:ring-1 focus:ring-gold"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="cms-slug" className="block font-medium text-tone-heading mb-1">
                          URL Slug *
                        </label>
                        <input
                          id="cms-slug"
                          value={slug}
                          onChange={(e) => {
                            setSlugLocked(true);
                            setSlug(slugify(e.target.value));
                          }}
                          placeholder="structural-equation-modeling-in-r"
                          className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper font-mono text-tone-body focus:outline-none focus:ring-1 focus:ring-gold"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label htmlFor="cms-reading" className="font-medium text-tone-heading">
                            Reading Time (mins)
                          </label>
                          <button
                            type="button"
                            onClick={() => setReadingTime(estimateReadingTime(bodyMarkdown))}
                            className="text-[11px] text-gold hover:underline cursor-pointer inline-flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            Auto-calc
                          </button>
                        </div>
                        <input
                          id="cms-reading"
                          type="number"
                          min={1}
                          value={readingTime}
                          onChange={(e) => setReadingTime(Number(e.target.value) || 1)}
                          className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper text-tone-body focus:outline-none focus:ring-1 focus:ring-gold"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="cms-standfirst" className="block font-medium text-tone-heading mb-1">
                        Standfirst / Summary *
                      </label>
                      <textarea
                        id="cms-standfirst"
                        rows={3}
                        value={standfirst}
                        onChange={(e) => setStandfirst(e.target.value)}
                        placeholder="Concise 1–2 sentence editorial summary shown on cards and at the top of the article..."
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper text-tone-body focus:outline-none focus:ring-1 focus:ring-gold"
                      />
                    </div>

                    {/* Markdown Editor with Toolbar & Live Preview */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <label className="font-medium text-tone-heading">
                          Article Body (Markdown) *
                        </label>
                        <div className="inline-flex border border-tone-rule rounded-[2px] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setEditorTab("write")}
                            className={`px-3 py-1 text-[11px] font-medium cursor-pointer ${
                              editorTab === "write" ? "bg-navy text-white" : "bg-paper text-tone-muted"
                            }`}
                          >
                            Write
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditorTab("preview")}
                            className={`px-3 py-1 text-[11px] font-medium cursor-pointer ${
                              editorTab === "preview" ? "bg-navy text-white" : "bg-paper text-tone-muted"
                            }`}
                          >
                            Preview
                          </button>
                        </div>
                      </div>

                      {editorTab === "write" ? (
                        <div className="border border-tone-rule rounded-[2px] overflow-hidden">
                          <div className="flex flex-wrap gap-1 p-2 bg-paper border-b border-tone-rule">
                            {[
                              { label: "H2", pre: "## ", suf: "", ph: "Section Heading" },
                              { label: "H3", pre: "### ", suf: "", ph: "Subsection" },
                              { label: "Bold", pre: "**", suf: "**", ph: "important point" },
                              { label: "Italic", pre: "*", suf: "*", ph: "emphasis" },
                              { label: "Quote", pre: "> ", suf: "", ph: "Key methodological insight" },
                              { label: "List", pre: "- ", suf: "", ph: "List item" },
                              { label: "Link", pre: "[", suf: "](https://)", ph: "link text" },
                              { label: "Code", pre: "`", suf: "`", ph: "syntax" },
                            ].map((btn) => (
                              <button
                                key={btn.label}
                                type="button"
                                onClick={() => insertMarkdownSnippet(btn.pre, btn.suf, btn.ph)}
                                className="px-2 py-1 text-[11px] font-medium bg-white border border-tone-rule rounded-[2px] hover:border-navy text-tone-heading cursor-pointer"
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                          <textarea
                            ref={bodyTextareaRef}
                            rows={16}
                            value={bodyMarkdown}
                            onChange={(e) => setBodyMarkdown(e.target.value)}
                            placeholder="Write your full scholarly article in Markdown. Separate paragraphs with blank lines..."
                            className="w-full p-3 bg-white text-tone-body font-mono text-xs leading-relaxed focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div className="p-6 border border-tone-rule rounded-[2px] bg-white min-h-[320px]">
                          {bodyMarkdown.trim() ? (
                            <MarkdownRenderer content={bodyMarkdown} />
                          ) : (
                            <p className="text-stone-400 italic">Nothing to preview yet.</p>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* SEO & Metadata */}
                <Card background="white">
                  <CardHeader>
                    <CardTitle className="text-base font-serif text-tone-heading">
                      SEO &amp; Canonical Settings
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div>
                      <label className="block font-medium text-tone-heading mb-1">
                        SEO Title Override (optional)
                      </label>
                      <input
                        value={seoTitle}
                        onChange={(e) => setSeoTitle(e.target.value)}
                        placeholder="Leave blank to use Article Title"
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-tone-heading mb-1">
                        SEO Meta Description (optional)
                      </label>
                      <textarea
                        rows={2}
                        value={seoDescription}
                        onChange={(e) => setSeoDescription(e.target.value)}
                        placeholder="Leave blank to use Standfirst"
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-tone-heading mb-1">
                        Canonical URL (optional)
                      </label>
                      <input
                        value={canonicalUrl}
                        onChange={(e) => setCanonicalUrl(e.target.value)}
                        placeholder="https://gradedge.com/blog/..."
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper font-mono"
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Sidebar Settings Column */}
              <div className="lg:col-span-4 space-y-6">
                {/* Category, Tags & Publishing */}
                <Card background="white" topRuleGold>
                  <CardHeader>
                    <CardTitle className="text-base font-serif text-tone-heading">
                      Publishing &amp; Taxonomy
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="cms-category" className="font-medium text-tone-heading">
                          Category *
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowNewCatModal(true)}
                          className="text-[11px] text-gold hover:underline cursor-pointer"
                        >
                          + New Category
                        </button>
                      </div>
                      <select
                        id="cms-category"
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper text-tone-heading focus:outline-none focus:ring-1 focus:ring-gold"
                      >
                        <option value="">Uncategorized</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="cms-tags" className="block font-medium text-tone-heading mb-1">
                        Tags (comma-separated)
                      </label>
                      <input
                        id="cms-tags"
                        value={tagsInput}
                        onChange={(e) => setTagsInput(e.target.value)}
                        placeholder="e.g. R, Econometrics, PhD Methodology"
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                      <div>
                        <label htmlFor="cms-status" className="block font-medium text-tone-heading mb-1">
                          Publication Status
                        </label>
                        <select
                          id="cms-status"
                          value={status}
                          onChange={(e) =>
                            setStatus(e.target.value as "draft" | "scheduled" | "published" | "archived")
                          }
                          className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                        >
                          <option value="draft">Draft</option>
                          <option value="published">Published</option>
                          <option value="scheduled">Scheduled</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="cms-date" className="block font-medium text-tone-heading mb-1">
                          Publish Date &amp; Time
                        </label>
                        <input
                          id="cms-date"
                          type="datetime-local"
                          value={publishedAt}
                          onChange={(e) => setPublishedAt(e.target.value)}
                          className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isFeatured}
                        onChange={(e) => setIsFeatured(e.target.checked)}
                        className="rounded border-tone-rule text-navy focus:ring-gold"
                      />
                      <span className="font-medium text-tone-heading">
                        Feature as Lead Article on Blog Home
                      </span>
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 pt-2 border-t border-tone-rule">
                      <div>
                        <label className="block font-medium text-tone-heading mb-1">Author Name</label>
                        <input
                          value={authorName}
                          onChange={(e) => setAuthorName(e.target.value)}
                          className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-tone-heading mb-1">Author Byline / Role</label>
                        <input
                          value={authorRole}
                          onChange={(e) => setAuthorRole(e.target.value)}
                          className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Featured Image & Upload */}
                <Card background="white">
                  <CardHeader>
                    <CardTitle className="text-base font-serif text-tone-heading">
                      Featured Image &amp; Media
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/svg+xml"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        disabled={uploading}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {uploading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            Uploading to Storage...
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5 mr-1.5" />
                            Upload Cover Image
                          </>
                        )}
                      </Button>
                    </div>

                    <div>
                      <span className="block text-[11px] font-medium text-tone-muted mb-1.5">
                        Or choose a library cover:
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {PRESET_IMAGES.map((img) => (
                          <button
                            key={img.url}
                            type="button"
                            onClick={() => setFeaturedImage(img.url)}
                            className={`px-2 py-1.5 text-[11px] rounded-[2px] border text-left truncate cursor-pointer ${
                              featuredImage === img.url
                                ? "border-gold bg-cream text-navy font-medium"
                                : "border-tone-rule bg-paper text-tone-muted hover:text-navy"
                            }`}
                          >
                            {img.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block font-medium text-tone-heading mb-1">
                        Image URL / Path *
                      </label>
                      <input
                        value={featuredImage}
                        onChange={(e) => setFeaturedImage(e.target.value)}
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper font-mono"
                      />
                    </div>

                    <div>
                      <label className="block font-medium text-tone-heading mb-1">
                        Screen-Reader Alt Text *
                      </label>
                      <textarea
                        rows={2}
                        value={featuredImageAlt}
                        onChange={(e) => setFeaturedImageAlt(e.target.value)}
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                      />
                    </div>

                    <div>
                      <label className="block font-medium text-tone-heading mb-1">
                        Image Caption (optional)
                      </label>
                      <input
                        value={featuredImageCaption}
                        onChange={(e) => setFeaturedImageCaption(e.target.value)}
                        placeholder="Editorial photography caption"
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                      />
                    </div>

                    <div className="border border-tone-rule rounded-[2px] overflow-hidden bg-paper">
                      <Photo
                        src={featuredImage || "/images/blog/header.jpg"}
                        alt={featuredImageAlt || "Article preview"}
                        aspectRatio="16:9"
                        caption={featuredImageCaption || undefined}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: CATEGORIES MANAGER */}
        {view === "categories" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <Card background="white" topRuleGold>
                <CardHeader>
                  <CardTitle className="text-base font-serif text-tone-heading">
                    Add New Category
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateCategory} className="space-y-4 text-xs">
                    <div>
                      <label className="block font-medium text-tone-heading mb-1">
                        Category Name *
                      </label>
                      <input
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="e.g. Systematic Reviews"
                        required
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-tone-heading mb-1">
                        Description (optional)
                      </label>
                      <textarea
                        rows={3}
                        value={newCatDesc}
                        onChange={(e) => setNewCatDesc(e.target.value)}
                        placeholder="Short editorial description shown on the category archive page..."
                        className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                      />
                    </div>
                    <Button type="submit" variant="accent" size="sm" disabled={creatingCat}>
                      {creatingCat ? "Creating..." : "Create Category"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-7">
              <Card background="white">
                <CardHeader>
                  <CardTitle className="text-base font-serif text-tone-heading">
                    Existing Categories
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-tone-rule">
                    {categories.map((cat) => (
                      <div
                        key={cat.id}
                        className="p-4 flex items-center justify-between gap-4 hover:bg-paper/40"
                      >
                        <div>
                          <div className="font-serif text-sm font-semibold text-tone-heading">
                            {cat.name}
                          </div>
                          <div className="font-mono text-[10px] text-stone-400">
                            /blog/category/{cat.slug} &bull; {cat.post_count ?? 0} article(s)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="p-1.5 border border-red-200 rounded-[2px] text-red-700 hover:bg-red-50 cursor-pointer"
                          title="Delete category"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Inline Modal for Quick Category Creation while inside Editor */}
        {showNewCatModal && (
          <div className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white border border-tone-rule rounded-[4px] w-full max-w-md p-6 space-y-4 shadow-xl">
              <h3 className="font-serif text-lg text-tone-heading font-semibold">
                Create Blog Category
              </h3>
              <form onSubmit={handleCreateCategory} className="space-y-4 text-xs">
                <div>
                  <label className="block font-medium text-tone-heading mb-1">
                    Category Name *
                  </label>
                  <input
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="e.g. Research Ethics"
                    required
                    className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                  />
                </div>
                <div>
                  <label className="block font-medium text-tone-heading mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    className="w-full px-3 py-2 border border-tone-rule rounded-[2px] bg-paper"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowNewCatModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="accent" size="sm" disabled={creatingCat}>
                    {creatingCat ? "Saving..." : "Create"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
