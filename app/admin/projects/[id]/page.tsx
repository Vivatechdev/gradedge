"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";

export default function AdminProjectDetailPage() {
  const params = useParams();
  const id = (params?.id as string) || "";

  return (
    <DashboardShell
      role="admin"
      title={`Brief Review: ${id}`}
      user={{
        name: "Platform Administrator",
        email: "support@getgradedge.com",
        institution: "Academic Operations Hub",
      }}
    >
      <div className="space-y-6 max-w-5xl">
        <div>
          <Link
            href="/admin/projects"
            className="inline-flex items-center gap-1.5 text-xs font-sans text-tone-muted hover:text-navy transition-colors mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Briefs</span>
          </Link>
        </div>

        <Card className="bg-white border-tone-rule">
          <CardContent className="p-8 text-center space-y-2">
            <h1 className="font-serif text-xl text-tone-heading font-medium">
              Project Brief Not Found
            </h1>
            <p className="text-xs text-stone-500 font-sans">
              No live project brief was found for ID{" "}
              <span className="font-mono">{id || "unknown"}</span>.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
