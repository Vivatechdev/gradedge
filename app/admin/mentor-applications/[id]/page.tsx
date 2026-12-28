import { DashboardShell } from "@/components/layout/dashboard-shell";
import { MentorApplicationDetail } from "@/components/admin/mentor-application-detail";

export default async function AdminMentorApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <DashboardShell role="admin" title="Mentor Application Review">
      <MentorApplicationDetail applicationId={id} />
    </DashboardShell>
  );
}

