import { DashboardShell } from "@/components/layout/dashboard-shell";
import { MentorApplicationsConsole } from "@/components/admin/mentor-applications-console";

export default function AdminMentorApplicationsPage() {
  return (
    <DashboardShell role="admin" title="Mentor Onboarding Pipeline">
      <MentorApplicationsConsole />
    </DashboardShell>
  );
}

