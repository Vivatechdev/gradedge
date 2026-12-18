import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAllServices } from "@/lib/data/services-content";
import { PPP_MEMBERSHIP_PLANS } from "@/lib/currency/ppp-pricing";

export const dynamic = "force-dynamic";

interface PageSearchEntry {
  href: string;
  title: string;
  description: string;
  keywords: string;
}

const SITE_PAGES: PageSearchEntry[] = [
  {
    href: "/pricing",
    title: "Pricing — Services and Membership Rates",
    description: "Transparent starting rates for all 20 services, monthly membership plans, and scope calculator.",
    keywords: "pricing rates cost fees ngn usd calculator complexity phd masters",
  },
  {
    href: "/services",
    title: "All Research Mentoring Services",
    description: "Explore all 20 academic mentoring, data analysis, editing, publishing, and defense coaching services.",
    keywords: "services catalog dissertation thesis analysis editing publishing coaching",
  },
  {
    href: "/membership",
    title: "Monthly Membership Plans",
    description: "Ongoing mentor access with Scholar (Basic), Research Foundation, and Fellow (VIP) monthly tiers.",
    keywords: "membership plans scholar foundation fellow vip monthly recurring subscription",
  },
  {
    href: "/accelerator",
    title: "9-Month Doctoral Accelerator Program",
    description: "Structured cohort mentorship with bi-weekly 1-on-1 milestone reviews and defense simulations.",
    keywords: "accelerator doctoral cohort phd program 9 month 12 week",
  },
  {
    href: "/book",
    title: "Book a Free 20-Minute Consultation",
    description: "Schedule an introductory call with a GradEdge academic advisor to scope your research needs.",
    keywords: "book booking consultation call schedule appointment free advisor",
  },
  {
    href: "/about",
    title: "About GradEdge Academic Solutions",
    description: "Our scholarly mission, academic advisory standards, and commitment to research integrity.",
    keywords: "about gradedge mission team advisors mentors",
  },
  {
    href: "/about/how-it-works",
    title: "How GradEdge Works",
    description: "Step-by-step workflow from initial intake and mentor matching to chapter milestones and defense.",
    keywords: "how it works process workflow steps onboarding",
  },
  {
    href: "/about/academic-integrity",
    title: "Academic Integrity Commitment",
    description: "Zero ghostwriting policy: 100% researcher-authored scholarship with developmental mentoring.",
    keywords: "academic integrity ethics no ghostwriting plagiarism",
  },
  {
    href: "/institutions",
    title: "Institutional Partnerships",
    description: "Enterprise research training, cohort licensing, and graduate department workshops.",
    keywords: "institutions universities partnerships b2b workshops departments",
  },
  {
    href: "/resources",
    title: "Research Resources Hub",
    description: "Methodology guides, proposal templates, and academic glossary for postgraduate scholars.",
    keywords: "resources guides templates glossary downloads",
  },
  {
    href: "/resources/glossary",
    title: "Academic Research Glossary",
    description: "Key terms across quantitative econometrics, qualitative coding, and thesis design.",
    keywords: "glossary terms definitions vocabulary methodology",
  },
  {
    href: "/faq",
    title: "Frequently Asked Questions (FAQ)",
    description: "Answers on pricing, turnaround times, mentor matching, confidentiality, and academic integrity.",
    keywords: "faq questions answers help support turnaround",
  },
  {
    href: "/contact",
    title: "Contact GradEdge Support",
    description: "Reach our advisory and support team for general inquiries or institutional requests.",
    keywords: "contact email support help inquiry message",
  },
  {
    href: "/stories",
    title: "Scholar Success Stories",
    description: "Case examples of doctoral and Master's candidates supported through defense and publication.",
    keywords: "stories testimonials case studies results scholars",
  },
  {
    href: "/blog",
    title: "Research Blog and Methodology Articles",
    description: "In-depth essays on literature synthesis, statistical modeling, and academic publishing.",
    keywords: "blog articles essays guides writing statistics",
  },
  {
    href: "/legal/terms",
    title: "Terms of Service",
    description: "Terms and conditions governing the use of GradEdge Academic Solutions.",
    keywords: "terms legal agreement governing law nigeria",
  },
  {
    href: "/legal/privacy",
    title: "Privacy Policy",
    description: "How GradEdge protects your personal data, draft manuscripts, and research confidentiality.",
    keywords: "privacy policy data protection confidentiality gdpr",
  },
  {
    href: "/legal/refunds",
    title: "Refund and Cancellation Policy",
    description: "Eligibility and procedures for session cancellations, rescheduling, and refunds.",
    keywords: "refunds cancellation reschedule policy",
  },
];

const FALLBACK_SUBJECTS = [
  { slug: "health-sciences", title: "Health Sciences and Public Health", summary: "Epidemiology, biostatistics, clinical trials, and health policy research mentoring." },
  { slug: "social-sciences", title: "Social Sciences and Economics", summary: "Econometrics, development economics, sociology, and mixed-methods inquiry." },
  { slug: "business-finance", title: "Business, Management and Finance", summary: "Corporate governance, panel regression, PLS-SEM, and empirical finance." },
  { slug: "education", title: "Education and Pedagogy", summary: "Qualitative phenomenology, curriculum evaluation, and educational technology." },
  { slug: "engineering-computing", title: "Engineering and Computing", summary: "Technical manuscripts, IEEE formatting, and quantitative modeling." },
];

export async function GET(request: NextRequest) {
  const rawQ = (request.nextUrl.searchParams.get("q") ?? "").trim();
  const q = rawQ.replace(/[,().%\\]/g, " ").trim();
  const empty = { pages: [], services: [], subjects: [], posts: [], faqs: [], total: 0 };
  if (!q || q.length < 2) return NextResponse.json(empty);

  const lowerQ = q.toLowerCase();

  // 1. Search static site pages & membership tiers
  const matchedPages = [
    ...SITE_PAGES.filter(
      (p) =>
        p.title.toLowerCase().includes(lowerQ) ||
        p.description.toLowerCase().includes(lowerQ) ||
        p.keywords.toLowerCase().includes(lowerQ)
    ).map((p) => ({ href: p.href, title: p.title, description: p.description })),
    ...PPP_MEMBERSHIP_PLANS.filter(
      (m) =>
        m.name.toLowerCase().includes(lowerQ) ||
        m.description.toLowerCase().includes(lowerQ)
    ).map((m) => ({
      href: `/membership/join?plan=${m.slug}`,
      title: m.name,
      description: m.description,
    })),
  ].slice(0, 6);

  // 2. Search all 20 services from canonical catalog
  const localServices = getAllServices()
    .filter(
      (s) =>
        s.title.toLowerCase().includes(lowerQ) ||
        s.two_sentence_promise.toLowerCase().includes(lowerQ) ||
        s.category.toLowerCase().includes(lowerQ) ||
        s.format_text.toLowerCase().includes(lowerQ)
    )
    .slice(0, 8)
    .map((s) => ({
      slug: s.slug,
      title: s.title,
      summary: s.two_sentence_promise,
    }));

  // 3. Search Supabase tables (subjects, blog_posts, faqs, services)
  let dbSubjects: any[] = [];
  let dbPosts: any[] = [];
  let dbFaqs: any[] = [];

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY || (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
    try {
      const supabase = await createClient();
      const [subjectsRes, postsRes, faqsRes] = await Promise.all([
        supabase
          .from("subjects")
          .select("slug,title,summary")
          .or(`title.ilike.%${q}%,summary.ilike.%${q}%`)
          .limit(5),
        supabase
          .from("blog_posts")
          .select("slug,title,standfirst")
          .eq("status", "published")
          .or(`title.ilike.%${q}%,standfirst.ilike.%${q}%`)
          .limit(5),
        supabase
          .from("faqs")
          .select("question,answer")
          .eq("is_published", true)
          .or(`question.ilike.%${q}%,answer.ilike.%${q}%`)
          .limit(5),
      ]);

      dbSubjects = subjectsRes.data ?? [];
      dbPosts = postsRes.data ?? [];
      dbFaqs = faqsRes.data ?? [];
    } catch {
      // Keep local catalog results
    }
  }

  const matchedSubjects =
    dbSubjects.length > 0
      ? dbSubjects
      : FALLBACK_SUBJECTS.filter(
          (s) =>
            s.title.toLowerCase().includes(lowerQ) ||
            s.summary.toLowerCase().includes(lowerQ)
        ).slice(0, 5);

  const total =
    matchedPages.length +
    localServices.length +
    matchedSubjects.length +
    dbPosts.length +
    dbFaqs.length;

  return NextResponse.json({
    pages: matchedPages,
    services: localServices,
    subjects: matchedSubjects,
    posts: dbPosts,
    faqs: dbFaqs,
    total,
  });
}
