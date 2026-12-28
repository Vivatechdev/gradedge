"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X, AlertCircle } from "lucide-react";

interface QuickSearchResults {
  pages: { href: string; title: string; description: string }[];
  services: { slug: string; title: string; summary: string }[];
  subjects: { slug: string; title: string; summary: string }[];
  posts: { slug: string; title: string; standfirst: string | null }[];
  faqs: { question: string; answer: string }[];
  total: number;
}

const EMPTY: QuickSearchResults = {
  pages: [],
  services: [],
  subjects: [],
  posts: [],
  faqs: [],
  total: 0,
};

export function SiteSearchBar({
  className = "",
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<QuickSearchResults>(EMPTY);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(EMPTY);
      setHasSearched(false);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data);
        } else {
          setResults(EMPTY);
        }
      } catch {
        setResults(EMPTY);
      } finally {
        setHasSearched(true);
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setOpen(false);
    onNavigate?.();
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleItemClick = () => {
    setOpen(false);
    onNavigate?.();
  };

  const trimmed = query.trim();
  const showDropdown = open && trimmed.length >= 2;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <form onSubmit={handleSubmit} role="search" className="relative">
        <Search className="w-3.5 h-3.5 text-tone-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          aria-label="Search site"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
          placeholder="Search GradEdge..."
          className="w-full h-8 pl-8 pr-7 text-xs bg-white border border-tone-rule rounded-[2px] text-tone-heading placeholder:text-stone-400 focus:outline-none focus:border-gold transition-colors"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setResults(EMPTY);
              setHasSearched(false);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-navy cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div className="absolute right-0 mt-1.5 w-80 sm:w-96 max-h-[70vh] overflow-y-auto bg-white border border-tone-rule rounded-[2px] shadow-lg z-50 text-left">
          {loading ? (
            <div className="p-4 text-xs text-tone-muted">Searching GradEdge...</div>
          ) : hasSearched && results.total === 0 ? (
            <div className="p-4 space-y-2">
              <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded-[2px]">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    No results found for &ldquo;{trimmed}&rdquo;
                  </p>
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    Try keywords like &ldquo;pricing&rdquo;, &ldquo;dissertation&rdquo;, &ldquo;SPSS&rdquo;, or &ldquo;membership&rdquo;.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-tone-rule text-xs">
              {results.pages.slice(0, 3).map((p) => (
                <Link
                  key={p.href}
                  href={p.href}
                  onClick={handleItemClick}
                  className="block p-3 hover:bg-cream/40 transition-colors"
                >
                  <span className="text-[10px] uppercase font-mono text-gold block">Page</span>
                  <span className="font-serif font-semibold text-tone-heading block">
                    {p.title}
                  </span>
                </Link>
              ))}

              {results.services.slice(0, 4).map((s) => (
                <Link
                  key={s.slug}
                  href={`/services/${s.slug}`}
                  onClick={handleItemClick}
                  className="block p-3 hover:bg-cream/40 transition-colors"
                >
                  <span className="text-[10px] uppercase font-mono text-navy block">Service</span>
                  <span className="font-serif font-semibold text-tone-heading block">
                    {s.title}
                  </span>
                </Link>
              ))}

              {results.subjects.slice(0, 2).map((sub) => (
                <Link
                  key={sub.slug}
                  href={`/subjects/${sub.slug}`}
                  onClick={handleItemClick}
                  className="block p-3 hover:bg-cream/40 transition-colors"
                >
                  <span className="text-[10px] uppercase font-mono text-tone-muted block">
                    Discipline
                  </span>
                  <span className="font-serif font-semibold text-tone-heading block">
                    {sub.title}
                  </span>
                </Link>
              ))}

              {results.posts.slice(0, 2).map((post) => (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  onClick={handleItemClick}
                  className="block p-3 hover:bg-cream/40 transition-colors"
                >
                  <span className="text-[10px] uppercase font-mono text-tone-muted block">
                    Article
                  </span>
                  <span className="font-serif font-semibold text-tone-heading block">
                    {post.title}
                  </span>
                </Link>
              ))}

              <Link
                href={`/search?q=${encodeURIComponent(trimmed)}`}
                onClick={handleItemClick}
                className="block p-2.5 text-center font-semibold text-navy bg-paper hover:bg-cream transition-colors"
              >
                View all {results.total} result{results.total === 1 ? "" : "s"} &rarr;
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

