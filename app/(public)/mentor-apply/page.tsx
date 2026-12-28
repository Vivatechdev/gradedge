import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { buildMetadata } from "@/lib/metadata";
import { createClient } from "@/lib/supabase/server";
import { isVerifiedUser } from "@/lib/auth/redirects";
import { PageBreadcrumb } from "@/components/marketing/page-components";
import { MentorApplyWizard } from "@/components/mentor-apply/mentor-apply-wizard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildMetadata({
  title: "Mentor Application — GradEdge",
  description: "Apply to join the GradEdge academic mentorship team.",
  path: "/mentor-apply",
  noIndex: true,
});

export default async function MentorApplyPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?returnTo=/mentor-apply");
  }

  if (!isVerifiedUser(user)) {
    const emailParam = user.email ? `email=${encodeURIComponent(user.email)}&` : "";
    redirect(`/verify-email?${emailParam}next=/mentor-apply`);
  }

  const captchaSiteKey = process.env.NEXT_PUBLIC_CAPTCHA_SITE_KEY || "";

  return (
    <>
      <PageBreadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Become a Mentor", href: "/become-a-mentor" },
          { label: "Application" },
        ]}
      />
      <div className="site-container max-w-3xl py-10 md:py-14">
        <MentorApplyWizard
          userEmail={user.email || ""}
          captchaSiteKey={captchaSiteKey}
        />
      </div>
    </>
  );
}

