import type { Metadata } from "next";
import { buildMetadata } from "@/lib/metadata";
import { requireUser } from "@/lib/auth/server";
import { PageBreadcrumb } from "@/components/marketing/page-components";
import { MentorApplicationStatusClient } from "@/components/mentor-apply/mentor-application-status-client";

export const metadata: Metadata = buildMetadata({
  title: "Mentor Application Status — GradEdge",
  description: "Track your GradEdge mentor onboarding progress.",
  path: "/mentor-application",
  noIndex: true,
});

export default async function MentorApplicationStatusPage() {
  await requireUser("/mentor-application");

  return (
    <>
      <PageBreadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Become a Mentor", href: "/become-a-mentor" },
          { label: "Application Status" },
        ]}
      />
      <div className="site-container max-w-4xl py-10 md:py-14">
        <MentorApplicationStatusClient />
      </div>
    </>
  );
}
