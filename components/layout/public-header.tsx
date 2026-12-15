"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";
import { SiteSearchBar } from "./site-search-bar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [servicesDropdownOpen, setServicesDropdownOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileMenuOpen(false);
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
            <SiteSearchBar className="w-48 xl:w-56" />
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

            <Button href="/booking" variant="accent" size="sm">
              Book a free call
            </Button>
          </div>

          {/* Mobile Menu trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open Navigation Menu"
            className="lg:hidden inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-navy border border-tone-rule px-3 py-1.5 rounded-[2px] bg-white hover:bg-cream"
          >
            <span>Menu</span>
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </header>

      {/* Remodeled Slide-Over Mobile Menu */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-paper h-full flex flex-col justify-between overflow-y-auto shadow-2xl border-l border-tone-rule"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="bg-white px-5 py-4 flex items-center justify-between border-b border-tone-rule">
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
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 flex-1 space-y-6">
              {/* Live Site Search */}
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase tracking-widest text-tone-muted font-semibold block">
                  Search Platform
                </span>
                <SiteSearchBar
                  className="w-full"
                  onNavigate={() => setMobileMenuOpen(false)}
                />
              </div>

              {/* Collapsible Services Accordion */}
              <div className="border border-tone-rule bg-white rounded-[2px] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setMobileServicesOpen((prev) => !prev)}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-cream/50 active:bg-cream transition-colors cursor-pointer"
                  aria-expanded={mobileServicesOpen}
                >
                  <div>
                    <span className="text-[10px] uppercase tracking-widest text-gold font-semibold block">
                      Service Catalog
                    </span>
                    <span className="font-serif text-base font-medium text-tone-heading">
                      Services and Focus Areas
                    </span>
                  </div>
                  <svg
                    className={cn(
                      "h-4 w-4 text-navy transition-transform duration-200",
                      mobileServicesOpen && "rotate-180"
                    )}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {mobileServicesOpen && (
                  <div className="border-t border-tone-rule divide-y divide-tone-rule bg-paper/60">
                    {SERVICE_CATEGORIES.map((cat) => {
                      const isActive = pathname === cat.href;
                      return (
                        <Link
                          key={cat.name}
                          href={cat.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className={cn(
                            "block px-4 py-3 transition-colors active:bg-cream",
                            isActive ? "bg-gold/10 border-l-2 border-l-gold" : "hover:bg-cream/60"
                          )}
                        >
                          <span className="text-sm font-medium text-tone-heading block">
                            {cat.name}
                          </span>
                          <span className="text-[11px] text-tone-muted line-clamp-1">
                            {cat.summary}
                          </span>
                        </Link>
                      );
                    })}
                    <Link
                      href="/services"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block px-4 py-2.5 text-xs font-semibold text-navy hover:text-gold bg-cream/40"
                    >
                      View all 20 services &rarr;
                    </Link>
                  </div>
                )}
              </div>

              {/* 2-Column Navigation Grid */}
              <div className="space-y-2.5">
                <span className="text-[10px] uppercase tracking-widest text-tone-muted font-semibold block">
                  Explore GradEdge
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {navLinks.map((link) => {
                    const isActive =
                      pathname === link.href || pathname.startsWith(`${link.href}/`);
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={cn(
                          "min-h-[44px] px-3.5 py-2.5 rounded-[2px] border text-sm font-medium flex items-center justify-between transition-all active:scale-[0.98]",
                          isActive
                            ? "border-gold bg-gold/10 text-navy font-semibold"
                            : "border-tone-rule bg-white text-tone-heading hover:border-navy/40 hover:bg-cream/40"
                        )}
                      >
                        <span className="truncate">{link.label}</span>
                        {isActive && <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" />}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Pinned Bottom Actions */}
            <div className="p-5 border-t border-tone-rule bg-cream space-y-3">
              <div onClick={() => setMobileMenuOpen(false)}>
                <Button href="/booking" variant="accent" size="lg" className="w-full text-center">
                  Book a free 20-minute call
                </Button>
              </div>

              {isLoggedIn ? (
                <div onClick={() => setMobileMenuOpen(false)}>
                  <Button href={dashboardHref} variant="secondary" size="md" className="w-full">
                    Go to Dashboard
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div onClick={() => setMobileMenuOpen(false)}>
                    <Button href="/login" variant="secondary" size="sm" className="w-full">
                      Log in
                    </Button>
                  </div>
                  <div onClick={() => setMobileMenuOpen(false)}>
                    <Button href="/register" variant="primary" size="sm" className="w-full">
                      Create Account
                    </Button>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-tone-muted text-center">
                Zero obligation. Strictly confidential academic advisory.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
