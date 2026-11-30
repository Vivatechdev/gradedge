"use client";

import React, { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  ShieldCheck,
  UserPlus,
  UserX,
  UserCheck,
  Trash2,
  Crown,
  Lock,
} from "lucide-react";

interface AdminMember {
  id: string;
  full_name: string;
  email: string;
  status: "active" | "suspended";
  created_at: string;
  is_super_admin: boolean;
}

export default function AdminTeamPage() {
  const { showToast } = useToast();
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  const loadAdmins = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/admins");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load admin team.");
      setAdmins(data.admins || []);
      setIsSuperAdmin(Boolean(data.isSuperAdmin));
    } catch (err: any) {
      showToast(err.message || "Could not load administrators.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmins();
  }, []);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName.trim(), email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add administrator.");

      showToast(
        data.inviteSent
          ? `Administrator added and password setup email sent to ${email.trim()}.`
          : `Administrator ${fullName.trim()} added.`,
        "success"
      );
      setFullName("");
      setEmail("");
      await loadAdmins();
    } catch (err: any) {
      showToast(err.message || "Could not add administrator.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (
    targetUserId: string,
    action: "suspend" | "activate" | "remove"
  ) => {
    setBusyId(targetUserId);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update administrator.");

      showToast(
        action === "remove"
          ? "Administrator access removed."
          : action === "suspend"
          ? "Administrator suspended."
          : "Administrator reactivated.",
        "success"
      );
      await loadAdmins();
    } catch (err: any) {
      showToast(err.message || "Action failed.", "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell
      role="admin"
      title="Admin Team"
      user={{
        name: isSuperAdmin ? "Super Admin" : "Platform Administrator",
        email: "support@getgradedge.com",
        institution: "GradEdge Administration",
      }}
    >
      <div className="space-y-6 max-w-5xl">
        {/* Header */}
        <div className="border-b border-tone-rule pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="type-micro text-gold uppercase tracking-wider">
                Access Governance
              </span>
              {isSuperAdmin && (
                <Badge variant="gold" className="text-[10px]">
                  Super Admin
                </Badge>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-medium text-tone-heading">
              Platform Administrators
            </h1>
            <p className="text-xs sm:text-sm text-tone-muted mt-1">
              Manage who has administrative access to the GradEdge Operations Hub.
            </p>
          </div>
        </div>

        {/* Super Admin Only: Add New Admin Form */}
        {isSuperAdmin ? (
          <Card className="bg-white border-tone-rule shadow-xs">
            <CardHeader className="border-b border-tone-rule pb-4">
              <CardTitle className="font-serif text-lg text-tone-heading flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-gold" />
                <span>Add New Administrator</span>
              </CardTitle>
              <p className="text-xs text-stone-500 font-sans">
                The new administrator will receive an email with a secure link to set their password and sign in.
              </p>
            </CardHeader>
            <CardContent className="p-5">
              <form
                onSubmit={handleAddAdmin}
                className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
              >
                <div className="sm:col-span-4 space-y-1.5">
                  <label className="block text-xs font-medium text-tone-heading">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Jane Doe"
                    className="w-full px-3 py-2 text-sm border border-tone-rule rounded-[2px] bg-paper focus:outline-none focus:border-gold"
                  />
                </div>
                <div className="sm:col-span-5 space-y-1.5">
                  <label className="block text-xs font-medium text-tone-heading">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@getgradedge.com"
                    className="w-full px-3 py-2 text-sm border border-tone-rule rounded-[2px] bg-paper focus:outline-none focus:border-gold"
                  />
                </div>
                <div className="sm:col-span-3">
                  <Button
                    type="submit"
                    variant="accent"
                    disabled={submitting}
                    className="w-full"
                  >
                    {submitting ? "Adding..." : "Add Admin"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-paper border-tone-rule">
            <CardContent className="p-4 flex items-center gap-3 text-xs text-stone-600 font-sans">
              <Lock className="w-4 h-4 text-gold shrink-0" />
              <span>
                Only the Super Admin can add, suspend, or remove platform administrators.
              </span>
            </CardContent>
          </Card>
        )}

        {/* Current Administrators List */}
        <Card className="bg-white border-tone-rule shadow-xs">
          <CardHeader className="border-b border-tone-rule pb-4 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="font-serif text-lg text-tone-heading">
                Active Admin Roster ({admins.length})
              </CardTitle>
            </div>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </CardHeader>
          <CardContent className="p-0 divide-y divide-tone-rule">
            {loading ? (
              <div className="p-8 text-center text-xs text-stone-500">
                Loading administrators...
              </div>
            ) : admins.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-500">
                No administrators found.
              </div>
            ) : (
              admins.map((admin) => (
                <div
                  key={admin.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif font-semibold text-base text-tone-heading">
                        {admin.full_name}
                      </span>
                      {admin.is_super_admin ? (
                        <Badge variant="gold" className="text-[10px] inline-flex items-center gap-1">
                          <Crown className="w-3 h-3" />
                          Super Admin
                        </Badge>
                      ) : (
                        <Badge variant="navy" className="text-[10px]">
                          Admin
                        </Badge>
                      )}
                      <Badge
                        variant={admin.status === "active" ? "success" : "warning"}
                        className="text-[10px]"
                      >
                        {admin.status === "active" ? "Active" : "Suspended"}
                      </Badge>
                    </div>
                    <p className="text-xs text-stone-500 font-sans">{admin.email}</p>
                  </div>

                  {isSuperAdmin && !admin.is_super_admin && (
                    <div className="flex items-center gap-2 shrink-0">
                      {admin.status === "active" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId === admin.id}
                          onClick={() => handleAction(admin.id, "suspend")}
                        >
                          <UserX className="w-3.5 h-3.5 mr-1" />
                          Suspend
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={busyId === admin.id}
                          onClick={() => handleAction(admin.id, "activate")}
                        >
                          <UserCheck className="w-3.5 h-3.5 mr-1" />
                          Reactivate
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId === admin.id}
                        onClick={() => handleAction(admin.id, "remove")}
                        className="text-red-700 hover:text-red-800 hover:border-red-300"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
