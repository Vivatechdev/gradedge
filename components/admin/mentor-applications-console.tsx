"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatStatusLabel, ALL_MENTOR_STATUSES } from "@/lib/mentor-onboarding/state-machine";

type TabKey = "pipeline" | "import" | "config";

const BOARD_GROUPS = [
  { key: "submitted", label: "Submitted" },
  { key: "under_review", label: "Under Review" },
  { key: "info_needed", label: "Info Needed" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "id_pending", label: "ID Pending" },
  { key: "agreement_sent", label: "Agreement" },
  { key: "training", label: "Training" },
  { key: "pending_activation", label: "Ready to Activate" },
  { key: "active", label: "Active" },
  { key: "waitlisted", label: "Waitlisted" },
  { key: "declined", label: "Declined" },
];

export function MentorApplicationsConsole() {
  const [tab, setTab] = useState<TabKey>("pipeline");
  const [viewMode, setViewMode] = useState<"board" | "table">("board");
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters & pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [disciplineFilter, setDisciplineFilter] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [flagsOnly, setFlagsOnly] = useState(false);
  const [minScore, setMinScore] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  // Bulk action
  const [bulkTarget, setBulkTarget] = useState("shortlisted");

  // CSV Import state
  const [csvText, setCsvText] = useState("email,full_name,country,disciplines\ndr.ada@university.edu,Dr. Ada Okafor,Nigeria,Social Sciences");
  const [preApprovedSteps, setPreApprovedSteps] = useState<string[]>(["shortlisted"]);
  const [preApprovedReason, setPreApprovedReason] = useState("Invited senior faculty");
  const [importResult, setImportResult] = useState<any>(null);

  // Config state
  const [config, setConfig] = useState<any>(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      if (statusFilter) qs.set("status", statusFilter);
      if (disciplineFilter) qs.set("discipline", disciplineFilter);
      if (countryFilter) qs.set("country", countryFilter);
      if (flagsOnly) qs.set("flags", "true");
      if (minScore) qs.set("minScore", minScore);
      if (dateFrom) qs.set("dateFrom", dateFrom);
      if (dateTo) qs.set("dateTo", dateTo);
      qs.set("page", String(page));
      qs.set("pageSize", String(pageSize));

      const res = await fetch(`/api/admin/mentor-applications?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setApps(data.applications || []);
        setTotal(data.total || 0);
        setStatusCounts(data.statusCounts || {});
      }
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, disciplineFilter, countryFilter, flagsOnly, minScore, dateFrom, dateTo, page]);

  const loadConfig = useCallback(async () => {
    const res = await fetch("/api/admin/mentor-applications/config");
    const data = await res.json();
    if (res.ok) setConfig(data);
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    if (tab === "config" && !config) {
      loadConfig();
    }
  }, [tab, config, loadConfig]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkAction = async () => {
    if (selectedIds.length === 0) return;
    setNotice(null);
    const res = await fetch("/api/admin/mentor-applications/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedIds, toStatus: bulkTarget }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice(`Bulk update complete: ${data.succeeded} succeeded, ${data.failed.length} skipped/invalid.`);
      setSelectedIds([]);
      await loadApplications();
    } else {
      setNotice(data.error || "Bulk update failed.");
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const startIdx = lines[0]?.toLowerCase().startsWith("email") ? 1 : 0;
    const rows = lines.slice(startIdx).map((line) => {
      const [email = "", full_name = "", country = "", disc = ""] = line.split(",").map((c) => c.trim());
      return {
        email,
        full_name,
        country,
        disciplines: disc ? disc.split(";").map((d) => d.trim()).filter(Boolean) : [],
      };
    });

    const res = await fetch("/api/admin/mentor-applications/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows, preApprovedSteps, preApprovedReason }),
    });
    const data = await res.json();
    setImportResult(data);
    await loadApplications();
  };

  const saveSettings = async () => {
    if (!config) return;
    setSavingConfig(true);
    try {
      await fetch("/api/admin/mentor-applications/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "settings", settings: config.settings }),
      });
      setNotice("Onboarding settings saved.");
    } finally {
      setSavingConfig(false);
    }
  };

  const saveEmailTemplate = async (tpl: any) => {
    setSavingConfig(true);
    try {
      await fetch("/api/admin/mentor-applications/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "email_template", ...tpl }),
      });
      setNotice(`Saved email template "${tpl.name}".`);
    } finally {
      setSavingConfig(false);
    }
  };

  const saveAgreement = async (ag: any) => {
    setSavingConfig(true);
    try {
      await fetch("/api/admin/mentor-applications/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "agreement", ...ag }),
      });
      setNotice(`Saved agreement v${ag.version}.`);
    } finally {
      setSavingConfig(false);
    }
  };

  const saveTrainingModule = async (mod: any) => {
    setSavingConfig(true);
    try {
      await fetch("/api/admin/mentor-applications/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "training_module", ...mod }),
      });
      setNotice(`Saved training module "${mod.title}".`);
    } finally {
      setSavingConfig(false);
    }
  };

  const exportCsvUrl = `/api/admin/mentor-applications?format=csv&status=${encodeURIComponent(
    statusFilter
  )}&country=${encodeURIComponent(countryFilter)}&search=${encodeURIComponent(search)}`;

  return (
    <div className="space-y-6">
      {/* Top Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-tone-rule pb-3">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={tab === "pipeline" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("pipeline")}
          >
            Pipeline ({total})
          </Button>
          <Button
            type="button"
            variant={tab === "import" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("import")}
          >
            Invite & CSV Import
          </Button>
          <Button
            type="button"
            variant={tab === "config" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("config")}
          >
            Settings, Agreement & Templates
          </Button>
        </div>

        {tab === "pipeline" && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={viewMode === "board" ? "secondary" : "outline"}
              size="sm"
              onClick={() => setViewMode("board")}
            >
              Board View
            </Button>
            <Button
              type="button"
              variant={viewMode === "table" ? "secondary" : "outline"}
              size="sm"
              onClick={() => setViewMode("table")}
            >
              Table View
            </Button>
            <Button href={exportCsvUrl} variant="outline" size="sm">
              Export CSV
            </Button>
          </div>
        )}
      </div>

      {notice && (
        <div className="p-3 bg-paper border border-gold rounded-[2px] text-sm text-tone-heading">
          {notice}
        </div>
      )}

      {/* TAB 1: PIPELINE */}
      {tab === "pipeline" && (
        <div className="space-y-5">
          {/* Search & Filters */}
          <div className="p-4 bg-white border border-tone-rule rounded-[2px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, institution..."
              className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
            >
              <option value="">All statuses</option>
              {ALL_MENTOR_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatStatusLabel(s)} ({statusCounts[s] || 0})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Filter country..."
              className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
            />
            <input
              type="text"
              value={disciplineFilter}
              onChange={(e) => {
                setDisciplineFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Exact discipline..."
              className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
            />
            <input
              type="number"
              min={1}
              max={5}
              step="0.5"
              value={minScore}
              onChange={(e) => {
                setMinScore(e.target.value);
                setPage(1);
              }}
              placeholder="Min rubric score (1-5)"
              className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
            />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-tone-body px-2">
              <input
                type="checkbox"
                checked={flagsOnly}
                onChange={(e) => {
                  setFlagsOnly(e.target.checked);
                  setPage(1);
                }}
              />
              <span>Flagged only</span>
            </label>
          </div>

          {/* Bulk actions */}
          {selectedIds.length > 0 && (
            <div className="p-3 bg-paper border border-gold rounded-[2px] flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium text-tone-heading">
                {selectedIds.length} selected
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={bulkTarget}
                  onChange={(e) => setBulkTarget(e.target.value)}
                  className="px-3 py-1.5 border border-tone-rule rounded-[2px] text-sm bg-white"
                >
                  <option value="under_review">Move to Under Review</option>
                  <option value="shortlisted">Shortlist (Start ID Check)</option>
                  <option value="waitlisted">Waitlist</option>
                  <option value="declined">Decline</option>
                </select>
                <Button type="button" variant="accent" size="sm" onClick={handleBulkAction}>
                  Apply Bulk Action
                </Button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="p-6 bg-white border border-tone-rule rounded-[2px] text-sm text-tone-muted">
              Loading applications...
            </div>
          ) : viewMode === "board" ? (
            <div className="overflow-x-auto pb-4">
              <div className="flex gap-4 min-w-[1100px]">
                {BOARD_GROUPS.map((col) => {
                  const colApps = apps.filter((a) => a.status === col.key);
                  return (
                    <div
                      key={col.key}
                      className="w-64 shrink-0 bg-paper border border-tone-rule rounded-[2px] p-3 space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-tone-rule pb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-tone-heading">
                          {col.label}
                        </span>
                        <Badge variant="default">{statusCounts[col.key] || colApps.length}</Badge>
                      </div>
                      <div className="space-y-2">
                        {colApps.length === 0 ? (
                          <p className="text-xs text-tone-muted py-2">No items</p>
                        ) : (
                          colApps.map((app) => (
                            <Link
                              key={app.id}
                              href={`/admin/mentor-applications/${app.id}`}
                              className="block p-3 bg-white border border-tone-rule hover:border-gold rounded-[2px] space-y-1 transition-colors"
                            >
                              <div className="text-sm font-medium text-tone-heading truncate">
                                {app.full_name || app.primary_email}
                              </div>
                              <div className="text-xs text-tone-muted truncate">
                                {app.highest_degree} · {app.country || "N/A"}
                              </div>
                              <div className="flex items-center justify-between text-[11px] pt-1">
                                <span className="text-tone-muted">
                                  Score: {app.scenario_score_avg ?? "-"}
                                </span>
                                {app.flag_count > 0 && (
                                  <span className="text-red-700 font-semibold">
                                    {app.flag_count} flag(s)
                                  </span>
                                )}
                              </div>
                            </Link>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-tone-rule rounded-[2px] overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-paper border-b border-tone-rule text-xs uppercase text-tone-muted">
                  <tr>
                    <th className="p-3 w-8"></th>
                    <th className="p-3">Applicant</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Country</th>
                    <th className="p-3">Disciplines</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Flags</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tone-rule">
                  {apps.map((app) => (
                    <tr key={app.id} className="hover:bg-paper/50">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(app.id)}
                          onChange={() => toggleSelect(app.id)}
                        />
                      </td>
                      <td className="p-3">
                        <div className="font-medium text-tone-heading">
                          {app.full_name || "(No name)"}
                        </div>
                        <div className="text-xs text-tone-muted">{app.primary_email}</div>
                      </td>
                      <td className="p-3">
                        <Badge variant="default">{formatStatusLabel(app.status)}</Badge>
                      </td>
                      <td className="p-3 text-tone-body">{app.country || "-"}</td>
                      <td className="p-3 text-xs text-tone-muted">
                        {(app.disciplines || []).join(", ") || "-"}
                      </td>
                      <td className="p-3">{app.scenario_score_avg ?? "-"}</td>
                      <td className="p-3">
                        {app.flag_count > 0 ? (
                          <span className="text-xs font-semibold text-red-700">
                            {app.flag_count}
                          </span>
                        ) : (
                          "0"
                        )}
                      </td>
                      <td className="p-3">
                        <Button
                          href={`/admin/mentor-applications/${app.id}`}
                          variant="outline"
                          size="sm"
                        >
                          Review
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between text-sm text-tone-muted">
            <span>
              Showing page {page} ({total} total applications)
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page * pageSize >= total}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INVITE & CSV IMPORT */}
      {tab === "import" && (
        <form
          onSubmit={handleCsvImport}
          className="p-6 bg-white border border-tone-rule rounded-[2px] space-y-4 max-w-3xl"
        >
          <h2 className="font-serif text-xl font-medium text-tone-heading">
            Invite & Bulk CSV Import
          </h2>
          <p className="text-sm text-tone-muted">
            Paste CSV rows (`email,full_name,country,disciplines` separated by semicolons) or upload a CSV file.
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setCsvText(await f.text());
            }}
            className="text-sm"
          />
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm font-mono"
          />
          <div className="space-y-2">
            <span className="block text-sm font-medium text-tone-heading">
              Pre-approved steps
            </span>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={preApprovedSteps.includes("shortlisted")}
                onChange={(e) =>
                  setPreApprovedSteps((prev) =>
                    e.target.checked ? ["shortlisted"] : []
                  )
                }
              />
              <span>Skip initial screening and start at Shortlisted (ID Verification)</span>
            </label>
          </div>
          <div>
            <label className="block text-sm font-medium text-tone-heading mb-1">
              Pre-approval reason
            </label>
            <input
              type="text"
              value={preApprovedReason}
              onChange={(e) => setPreApprovedReason(e.target.value)}
              className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
            />
          </div>
          <Button type="submit" variant="accent">
            Create Invites & Send Emails
          </Button>
          {importResult && (
            <div className="p-4 bg-paper border border-tone-rule rounded-[2px] text-xs space-y-1">
              <div>Created: {importResult.created?.length || 0}</div>
              <div>Errors: {importResult.errors?.length || 0}</div>
            </div>
          )}
        </form>
      )}

      {/* TAB 3: SETTINGS, AGREEMENT & TEMPLATES */}
      {tab === "config" && config && (
        <div className="space-y-8">
          <section className="p-6 bg-white border border-tone-rule rounded-[2px] space-y-4">
            <h2 className="font-serif text-xl font-medium text-tone-heading">
              Onboarding Settings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {Object.keys(config.settings || {}).map((key) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-tone-muted mb-1">
                    {key}
                  </label>
                  <input
                    type="text"
                    value={String(config.settings[key] ?? "").replace(/^"|"$/g, "")}
                    onChange={(e) =>
                      setConfig((prev: any) => ({
                        ...prev,
                        settings: { ...prev.settings, [key]: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm"
                  />
                </div>
              ))}
            </div>
            <Button type="button" variant="accent" disabled={savingConfig} onClick={saveSettings}>
              Save Settings
            </Button>
          </section>

          {/* Agreement Editor */}
          {(config.agreements || []).slice(0, 1).map((ag: any, idx: number) => (
            <section key={ag.id} className="p-6 bg-white border border-tone-rule rounded-[2px] space-y-4">
              <h2 className="font-serif text-xl font-medium text-tone-heading">
                Mentor Agreement Template (v{ag.version})
              </h2>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={ag.is_draft}
                  onChange={(e) => {
                    const next = [...config.agreements];
                    next[idx] = { ...ag, is_draft: e.target.checked };
                    setConfig({ ...config, agreements: next });
                  }}
                />
                <span>Show legal review draft banner</span>
              </label>
              <textarea
                rows={10}
                value={ag.body_markdown}
                onChange={(e) => {
                  const next = [...config.agreements];
                  next[idx] = { ...ag, body_markdown: e.target.value };
                  setConfig({ ...config, agreements: next });
                }}
                className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm font-mono"
              />
              <Button type="button" variant="accent" disabled={savingConfig} onClick={() => saveAgreement(ag)}>
                Save Agreement Template
              </Button>
            </section>
          ))}

          {/* Training Modules Editor */}
          <section className="p-6 bg-white border border-tone-rule rounded-[2px] space-y-4">
            <h2 className="font-serif text-xl font-medium text-tone-heading">
              Training Modules
            </h2>
            {(config.modules || []).map((mod: any, idx: number) => (
              <div key={mod.id} className="p-4 bg-paper border border-tone-rule rounded-[2px] space-y-2">
                <input
                  type="text"
                  value={mod.title}
                  onChange={(e) => {
                    const next = [...config.modules];
                    next[idx] = { ...mod, title: e.target.value };
                    setConfig({ ...config, modules: next });
                  }}
                  className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm font-medium bg-white"
                />
                <textarea
                  rows={3}
                  value={mod.body_markdown}
                  onChange={(e) => {
                    const next = [...config.modules];
                    next[idx] = { ...mod, body_markdown: e.target.value };
                    setConfig({ ...config, modules: next });
                  }}
                  className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
                />
                <Button type="button" variant="outline" size="sm" onClick={() => saveTrainingModule(mod)}>
                  Save Module
                </Button>
              </div>
            ))}
          </section>

          {/* Editable Email Templates */}
          <section className="p-6 bg-white border border-tone-rule rounded-[2px] space-y-4">
            <h2 className="font-serif text-xl font-medium text-tone-heading">
              Editable Email Templates
            </h2>
            {(config.emailTemplates || []).map((tpl: any, idx: number) => (
              <div key={tpl.template_key} className="p-4 bg-paper border border-tone-rule rounded-[2px] space-y-2">
                <div className="text-xs font-semibold uppercase text-tone-muted">
                  {tpl.name} ({tpl.template_key})
                </div>
                <input
                  type="text"
                  value={tpl.subject}
                  onChange={(e) => {
                    const next = [...config.emailTemplates];
                    next[idx] = { ...tpl, subject: e.target.value };
                    setConfig({ ...config, emailTemplates: next });
                  }}
                  className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm bg-white"
                />
                <textarea
                  rows={3}
                  value={tpl.body_html}
                  onChange={(e) => {
                    const next = [...config.emailTemplates];
                    next[idx] = { ...tpl, body_html: e.target.value };
                    setConfig({ ...config, emailTemplates: next });
                  }}
                  className="w-full px-3 py-2 border border-tone-rule rounded-[2px] text-sm font-mono bg-white"
                />
                <Button type="button" variant="outline" size="sm" onClick={() => saveEmailTemplate(tpl)}>
                  Save Template
                </Button>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}

