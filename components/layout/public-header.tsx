"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";
import { SiteSearchBar } from "./site-search-bar";
import { Button } from "@/components/ui/button";
import { MENTOR_CTA } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Search, X, ChevronRight } from "lucide-react";

export const SERVICE_CATEGORIES = [
  {
    name: "Dissertation Support",
    href: "/services/dissertation-support",
    summary: "Dissertation and thesis mentoring, research formulation, literature review",
  },
  {
    name: "Data Analysis",
    href: "/services/data-analysis",
    summary: "SPSS, R, Python, Stata, NVivo, SmartPLS and structural equation modeling",
  },
  {
    name: "Editing and Writing Quality",
    href: "/services/editing-and-writing-quality",
    summary: "Academic editing, proofreading, referencing and similarity review",
  },
  {
    name: "Publishing and Career",
    href: "/services/publishing-and-career",
    summary: "Journal conversion, grant coaching, conference presentations",
  },
  {
    name: "Coaching and Training",
    href: "/services/coaching-and-training",
    summary: "One-on-one tutoring, institutional workshops, oral defense coaching",
  },
];

export function PublicHeader({
  isLoggedIn = false,
  userRole = "student",
}: {
  isLoggedIn?: boolean;
  userRole?: string;
}) {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setServicesDropdownOpen(false);
  }

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: "The Accelerator", href: "/accelerator" },
    { label: "Pricing", href: "/pricing" },
    { label: "Subjects", href: "/subjects" },
    { label: "Resources", href: "/resources" },
    { label: "Blog", href: "/blog" },
  ];

  const dashboardHref = userRole === "admin" ? "/admin" : "/student";

  return (
    <>
      {/* Skip-to-content accessible link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-navy focus:text-white focus:outline-none"
      >
        Skip to main content
      </a>

      {/* Sticky header (no blur, flat paper background, hairline bottom border) */}
      <header
        className={cn(
          "sticky top-0 z-40 w-full bg-paper border-b border-tone-rule transition-all duration-150",
          isScrolled ? "py-2.5" : "py-3.5"
        )}
      >
        <div className="site-container flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Logo variant="full" href="/" />

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-6 text-sm" aria-label="Main Navigation">
              {/* Services Dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setServicesDropdownOpen(true)}
                onMouseLeave={() => setServicesDropdownOpen(false)}
              >
                <Link
                  href="/services"
                  className={cn(
                    "inline-flex items-center gap-1 py-1 text-tone-body hover:text-tone-heading transition-colors font-medium relative",
                    pathname.startsWith("/services") && "text-navy"
                  )}
                >
                  <span>Services</span>
                  <svg
                    className={cn(
                      "h-3.5 w-3.5 text-tone-muted transition-transform duration-150",
                      servicesDropdownOpen && "rotate-180"
                    )}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                  </svg>
                  {pathname.startsWith("/services") && (
                    <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-gold" />
                  )}
                </Link>

                {/* Services Dropdown Panel */}
                {servicesDropdownOpen && (
                  <div
                    className="absolute top-full -left-2 w-80 bg-white border border-tone-rule rounded-[2px] p-2 mt-1 z-50 divide-y divide-rule/60"
                    role="menu"
                  >
                    {SERVICE_CATEGORIES.map((cat) => (
                      <Link
                        key={cat.name}
                        href={cat.href}
                        className="block p-3 hover:bg-paper transition-colors rounded-[2px]"
                        role="menuitem"
                      >
                        <span className="block text-xs font-semibold text-tone-heading uppercase tracking-wider">
                          {cat.name}
                        </span>
                        <span className="block text-[11px] text-tone-muted mt-0.5 leading-snug">
                          {cat.summary}
                        </span>
                      </Link>
                    ))}
                    <div className="p-2 pt-3 text-right">
                      <Link
                        href="/services"
                        className="text-xs text-navy font-medium hover:underline inline-flex items-center gap-1"
                      >
                        View all 20 services &rarr;
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {navLinks.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "py-1 text-tone-body hover:text-tone-heading transition-colors font-medium relative",
                      isActive && "text-navy"
                    )}
                  >
                    <span>{link.label}</span>
                    {isActive && (
                      <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-gold" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Action buttons */}
          <div className="hidden lg:flex items-center gap-4">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search site"
              aria-expanded={searchOpen}
              className="p-2 text-navy hover:text-gold border border-tone-rule rounded-[2px] bg-white hover:bg-cream active:scale-95 transition-all cursor-pointer"
              title="Search GradEdge"
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            {isLoggedIn ? (
              <Link
                href={dashboardHref}
                className="text-xs font-medium uppercase tracking-wider text-tone-link hover:text-tone-heading underline decoration-gold underline-offset-4"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                href="/login"
                className="text-xs font-medium uppercase tracking-wider text-tone-muted hover:text-tone-heading transition-colors"
              >
                Log in
              </Link>
            )}

            <Button href={MENTOR_CTA.href} variant="secondary" size="sm">
              {MENTOR_CTA.label}
            </Button>

            <Button href="/booking" variant="accent" size="sm">
              Book a free call
            </Button>
          </div>

          {/* Mobile Search Lens + Menu trigger */}
          <div className="lg:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search site"
              aria-expanded={searchOpen}
              className="p-2 text-navy hover:text-gold border border-tone-rule rounded-[2px] bg-white hover:bg-cream active:scale-95 transition-all cursor-pointer"
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open Navigation Menu"
              className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-navy border border-tone-rule px-3 py-1.5 rounded-[2px] bg-white hover:bg-cream active:scale-95 transition-all cursor-pointer"
            >
              <span>Menu</span>
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Expandable Search Bar below Header */}
        {searchOpen && (
          <div className="border-t border-tone-rule bg-paper/95 py-3 px-4">
            <div className="max-w-2xl mx-auto flex items-center gap-2">
              <SiteSearchBar
                className="flex-1"
                onNavigate={() => setSearchOpen(false)}
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="text-xs text-tone-muted hover:text-navy px-2 py-1.5 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Clean Full-Screen Mobile Menu Sheet */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-paper flex flex-col justify-between overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          {/* Header inside mobile menu */}
          <div className="border-b border-tone-rule py-4 px-6 flex items-center justify-between bg-white sticky top-0 z-10">
            <div onClick={() => setMobileMenuOpen(false)}>
              <Logo variant="full" href="/" />
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close Menu"
              className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-navy hover:text-gold border border-tone-rule px-3 py-1.5 rounded-[2px] bg-paper active:scale-95 transition-all cursor-pointer"
            >
              <span>Close</span>
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Organized Editorial Navigation List */}
          <div className="px-6 py-6 flex-1 space-y-7 max-w-xl w-full mx-auto">
            {/* Section 1: Services and Focus Areas */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-widest text-gold font-semibold">
                  Services and Focus Areas
                </span>
                <Link
                  href="/services"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-[11px] font-medium text-navy hover:text-gold underline underline-offset-2"
                >
                  View all 20
                </Link>
              </div>
              <div className="bg-white border border-tone-rule rounded-[2px] divide-y divide-tone-rule">
                {SERVICE_CATEGORIES.map((cat) => {
                  const isActive = pathname === cat.href;
                  return (
                    <Link
                      key={cat.name}
                      href={cat.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center justify-between gap-3 px-4 py-3 transition-colors active:bg-cream",
                        isActive ? "bg-gold/10 border-l-2 border-l-gold" : "hover:bg-cream/40"
                      )}
                    >
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-tone-heading block">
                          {cat.name}
                        </span>
                        <span className="text-[11px] text-tone-muted block truncate">
                          {cat.summary}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-tone-muted shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Section 2: Explore GradEdge */}
            <section className="space-y-3">
              <span className="text-[10px] uppercase tracking-widest text-tone-muted font-semibold block">
                Explore GradEdge
              </span>
              <div className="bg-white border border-tone-rule rounded-[2px] divide-y divide-tone-rule">
                {navLinks.map((link) => {
                  const isActive =
                    pathname === link.href || pathname.startsWith(`${link.href}/`);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center justify-between px-4 py-3 transition-colors active:bg-cream",
                        isActive ? "bg-gold/10 border-l-2 border-l-gold" : "hover:bg-cream/40"
                      )}
                    >
                      <span
                        className={cn(
                          "font-serif text-base",
                          isActive ? "text-navy font-semibold" : "text-tone-heading"
                        )}
                      >
                        {link.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-tone-muted shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Section 3: Account Access */}
            <section className="space-y-2.5">
              <span className="text-[10px] uppercase tracking-widest text-tone-muted font-semibold block">
                Account
              </span>
              {isLoggedIn ? (
                <div onClick={() => setMobileMenuOpen(false)}>
                  <Button href={dashboardHref} variant="secondary" size="md" className="w-full">
                    Go to Dashboard
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div onClick={() => setMobileMenuOpen(false)}>
                    <Button href="/login" variant="secondary" size="md" className="w-full">
                      Log in
                    </Button>
                  </div>
                  <div onClick={() => setMobileMenuOpen(false)}>
                    <Button href="/register" variant="primary" size="md" className="w-full">
                      Create Account
                    </Button>
                  </div>
                </div>
              )}
              <div onClick={() => setMobileMenuOpen(false)} className="pt-1">
                <Button href={MENTOR_CTA.href} variant="secondary" size="md" className="w-full">
                  {MENTOR_CTA.label}
                </Button>
              </div>
            </section>
          </div>

          {/* Bottom pinned booking button */}
          <div className="p-6 border-t border-tone-rule bg-cream sticky bottom-0">
            <div className="max-w-xl mx-auto">
              <div onClick={() => setMobileMenuOpen(false)}>
                <Button href="/booking" variant="accent" size="lg" className="w-full text-center">
                  Book a free 20-minute call
                </Button>
              </div>
              <p className="text-[11px] text-tone-muted text-center mt-2.5">
                Zero obligation. Strictly confidential academic advisory.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
