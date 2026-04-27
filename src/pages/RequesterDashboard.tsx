import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  LayoutDashboard,
  Clock,
  CheckCircle,
  FileText,
  Plus,
  ExternalLink,
  Eye,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  RefreshCw,
} from "lucide-react";
import { ColumnSelector, OPTIONAL_COLUMNS, type OptionalColumnKey } from "../components/dashboard/ColumnSelector";
import { AdvancedFilterPanel, type AdvancedFilters } from "../components/dashboard/AdvancedFilterPanel";
import { workflowService, type OpenItem, type OpenItemsResponse } from "../services/workflowService";
import { documentService } from "../services/documentService";

import { SlidePanel } from "../components/common/SlidePanel";
import { FormReadOnlyView } from "../components/documents/FormReadOnlyView";
import { CommentsPanel } from "../components/workflow/CommentsPanel";
import { DocumentList } from "../components/documents/DocumentList";
import type { Document } from "../types/document";
import { usePageTitle } from "../hooks/usePageTitle";

const FLOWAGENT_APP_URL = import.meta.env.VITE_FLOWAGENT_APP_URL || "";

interface SummaryCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}

function SummaryCard({ title, value, icon, color }: SummaryCardProps) {
  return (
    <div className="rounded-lg bg-white px-3 py-2 shadow-sm border border-gray-200">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-medium text-gray-500 uppercase tracking-wide">{title}</p>
          <p className="text-xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${color}`}>{icon}</div>
      </div>
    </div>
  );
}

interface WorkflowGroup {
  workflow_id: number;
  workflow_name: string;
  items: OpenItem[];
  completedCount: number;
  totalTaskCount: number;
  commentCount: number;
  unreadCommentCount: number;
  hasUnreadComments: boolean;
  flowagentWorkflowId: number | null;
  workflowOwnerId: number | null;
  workflowOwnerName: string | null;
}

export function RequesterDashboard() {
  const navigate = useNavigate();
  usePageTitle("My Requests");

  // Open items state
  const [data, setData] = useState<OpenItemsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const setPage = (p: number | ((prev: number) => number)) => {
    const next = typeof p === "function" ? p(page) : p;
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (next <= 1) {
          params.delete("page");
        } else {
          params.set("page", String(next));
        }
        return params;
      },
      { replace: true },
    );
  };
  const perPage = Number(searchParams.get("per_page")) || 100;
  const setPerPage = (size: number) => {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("per_page", String(size));
        params.delete("page");
        return params;
      },
      { replace: true },
    );
  };
  const prevSearchRef = useRef(searchInput);

  // View panel state
  const [viewPanelOpen, setViewPanelOpen] = useState(false);
  const [viewFields, setViewFields] = useState<Record<string, string>>({});
  const [viewLoading, setViewLoading] = useState(false);
  const [viewTitle, setViewTitle] = useState("");
  const [viewDocuments, setViewDocuments] = useState<Document[]>([]);

  // Comment panel state
  const [commentPanelOpen, setCommentPanelOpen] = useState(false);
  const [commentWorkflowId, setCommentWorkflowId] = useState<number | null>(null);
  const [commentOwnerId, setCommentOwnerId] = useState<number | undefined>(undefined);
  const [commentOwnerName, setCommentOwnerName] = useState<string | undefined>(undefined);

  const [visibleOptionalCols, setVisibleOptionalCols] = useState<Set<OptionalColumnKey>>(new Set());
  const [advFilterOpen, setAdvFilterOpen] = useState(false);
  const [advFilters, setAdvFilters] = useState<AdvancedFilters>({});
  const [sortField, setSortField] = useState<string>("workflow_id");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [syncing, setSyncing] = useState(false);
  const syncControllerRef = useRef<AbortController | null>(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const result = await workflowService.getOpenItems({
        search: searchQuery || undefined,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        page,
        per_page: perPage,
        ...advFilters,
        sort_by: sortField,
        sort_dir: sortDir,
      });
      setData(result);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter, page, perPage, advFilters, sortField, sortDir]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  useEffect(() => {
    const t1 = setTimeout(() => fetchItems(), 5000);
    const t2 = setTimeout(() => fetchItems(), 15000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSyncStatus = async (workflowIds: number[], force = false) => {
    if (syncControllerRef.current) syncControllerRef.current.abort();
    const controller = new AbortController();
    syncControllerRef.current = controller;
    setSyncing(true);
    try {
      await workflowService.syncFlowAgentStatus(workflowIds, force, controller.signal);
      await fetchItems();
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== "AbortError") console.error(err);
    } finally {
      setSyncing(false);
      syncControllerRef.current = null;
    }
  };

  // Auto-sync FlowAgent statuses on initial data load
  useEffect(() => {
    if (data?.items.length) {
      const wfIds = [...new Set(data.items.map((i) => i.workflow_id))];
      handleSyncStatus(wfIds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.total]); // Trigger once when total changes (initial load)

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
      if (prevSearchRef.current !== searchInput) {
        setPage(1);
        prevSearchRef.current = searchInput;
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const blueprintCategories = data?.blueprint_categories ?? [];
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  // Group items by workflow_id
  const groupedItems = useMemo<WorkflowGroup[]>(() => {
    const map = new Map<number, WorkflowGroup>();
    for (const item of items) {
      let group = map.get(item.workflow_id);
      if (!group) {
        group = {
          workflow_id: item.workflow_id,
          workflow_name: item.workflow_name,
          items: [],
          completedCount: item.completed_tasks ?? 0,
          totalTaskCount: item.total_tasks ?? 0,
          commentCount: item.comment_count ?? 0,
          unreadCommentCount: item.unread_comment_count ?? 0,
          hasUnreadComments: item.has_unread_comments ?? false,
          flowagentWorkflowId: item.flowagent_workflow_id ?? null,
          workflowOwnerId: item.workflow_owner_id ?? null,
          workflowOwnerName: item.workflow_owner_name ?? null,
        };
        map.set(item.workflow_id, group);
      }
      group.items.push(item);
      if (item.total_tasks > group.totalTaskCount) group.totalTaskCount = item.total_tasks;
      if (item.completed_tasks > group.completedCount) group.completedCount = item.completed_tasks;
      if (item.comment_count > group.commentCount) group.commentCount = item.comment_count;
      if (item.flowagent_workflow_id) group.flowagentWorkflowId = item.flowagent_workflow_id;
    }
    return Array.from(map.values());
  }, [items]);

  // Summary counts — match status filter logic (Open / In Progress / Completed)
  const totalRequests = total;
  const openCount = groupedItems.filter((g) => g.completedCount === 0).length;
  const inProgressCount = groupedItems.filter((g) => g.completedCount > 0 && g.completedCount < g.totalTaskCount).length;
  const completedCount = groupedItems.filter((g) => g.completedCount === g.totalTaskCount && g.totalTaskCount > 0).length;

  const openFormView = async (workflowId: number, name: string) => {
    setViewTitle(name);
    setViewPanelOpen(true);
    setViewLoading(true);
    setViewDocuments([]);
    try {
      const [procData, docs] = await Promise.all([
        workflowService.getProcurementData(workflowId),
        documentService.getByWorkflow(workflowId).catch(() => []),
      ]);
      const fields: Record<string, string> = {};
      for (const [k, v] of Object.entries(procData)) {
        if (v != null) fields[k] = String(v);
      }
      setViewFields(fields);
      setViewDocuments(docs);
    } catch {
      setViewFields({});
    } finally {
      setViewLoading(false);
    }
  };

  const openComments = (group: WorkflowGroup) => {
    setCommentWorkflowId(group.workflow_id);
    setCommentOwnerId(group.workflowOwnerId ?? undefined);
    setCommentOwnerName(group.workflowOwnerName ?? undefined);
    setCommentPanelOpen(true);
  };

  const closeComments = useCallback(() => {
    setCommentPanelOpen(false);
    setCommentWorkflowId(null);
    fetchItems();
  }, [fetchItems]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      {/* Summary cards + New Request button */}
      <div className="flex items-start gap-3 mb-4 flex-shrink-0">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 flex-1">
          <SummaryCard
            title="Total Requests"
            value={loading ? "\u2014" : String(totalRequests)}
            icon={<FileText className="h-5 w-5 text-blue-600" />}
            color="bg-blue-50"
          />
          <SummaryCard
            title="Open"
            value={loading ? "\u2014" : String(openCount)}
            icon={<Clock className="h-5 w-5 text-yellow-600" />}
            color="bg-yellow-50"
          />
          <SummaryCard
            title="In Progress"
            value={loading ? "\u2014" : String(inProgressCount)}
            icon={<LayoutDashboard className="h-5 w-5 text-cyan-600" />}
            color="bg-cyan-50"
          />
          <SummaryCard
            title="Completed"
            value={loading ? "\u2014" : String(completedCount)}
            icon={<CheckCircle className="h-5 w-5 text-green-600" />}
            color="bg-green-50"
          />
        </div>
        <button
          onClick={() => navigate("/upload")}
          className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          New Request
        </button>
      </div>

      {/* Active requests table */}
      <div className="rounded-lg bg-white shadow-sm border border-gray-200 flex-1 flex flex-col min-h-0">
        <div className="px-3 py-2 border-b border-gray-200 bg-gray-50 flex-shrink-0 flex items-center gap-1.5 flex-wrap">
          <div className="relative w-[140px] xl:w-[180px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search requests..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white py-1.5 pl-9 pr-3 text-xs text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            onClick={() => {
              const wfIds = [...new Set((data?.items || []).map((i) => i.workflow_id))];
              handleSyncStatus(wfIds, true); // force=true for manual refresh
            }}
            disabled={syncing}
            className="flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            title="Sync FlowAgent statuses"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          </button>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-auto rounded-lg border border-gray-300 bg-white px-1.5 py-1.5 text-xs text-gray-900 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
          <button
            onClick={() => setAdvFilterOpen(true)}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs ${Object.values(advFilters).some(Boolean) ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"}`}
          >
            <SlidersHorizontal className="h-4 w-4" /> Filters
            {Object.values(advFilters).some(Boolean) && (
              <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                {Object.values(advFilters).filter(Boolean).length}
              </span>
            )}
          </button>
          <ColumnSelector visibleCols={visibleOptionalCols} onChange={setVisibleOptionalCols} />
          {(Object.values(advFilters).some(Boolean) || searchInput || statusFilter !== "ALL") && (
            <button
              onClick={() => {
                setAdvFilters({});
                setSearchInput("");
                setSearchQuery("");
                setStatusFilter("ALL");
                setPage(1);
              }}
              className="text-xs text-blue-600 hover:text-blue-800 whitespace-nowrap flex-shrink-0"
            >
              Clear Filters
            </button>
          )}
        </div>
        {!data && loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
        ) : groupedItems.length === 0 && !loading ? (
          <div className="p-8 text-center text-sm text-gray-500">No active requests. Upload documents to get started.</div>
        ) : (
          <div className={`overflow-auto flex-1 ${loading ? "opacity-50 pointer-events-none" : ""}`}>
            {syncing && (
              <div className="h-0.5 w-full bg-gray-200 overflow-hidden">
                <div className="h-full bg-blue-600 animate-pulse w-full" />
              </div>
            )}
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-gray-50 z-10">
                <tr className="border-b border-gray-200">
                  <th
                    className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700 w-[600px] min-w-[600px]"
                    onClick={() => handleSort("workflow_name")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Request
                      {sortField === "workflow_name" ? (
                        sortDir === "asc" ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )
                      ) : (
                        <ChevronUp className="h-3 w-3 text-gray-300" />
                      )}
                    </span>
                  </th>
                  <th
                    className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700"
                    onClick={() => handleSort("status")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Status
                      {sortField === "status" ? (
                        sortDir === "asc" ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )
                      ) : (
                        <ChevronUp className="h-3 w-3 text-gray-300" />
                      )}
                    </span>
                  </th>
                  <th
                    className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700"
                    onClick={() => handleSort("workflow_id")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Workflow ID
                      {sortField === "workflow_id" ? (
                        sortDir === "asc" ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )
                      ) : (
                        <ChevronUp className="h-3 w-3 text-gray-300" />
                      )}
                    </span>
                  </th>
                  <th
                    className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700"
                    onClick={() => handleSort("days_pending")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Days
                      {sortField === "days_pending" ? (
                        sortDir === "asc" ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )
                      ) : (
                        <ChevronUp className="h-3 w-3 text-gray-300" />
                      )}
                    </span>
                  </th>
                  <th
                    className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700"
                    onClick={() => handleSort("due_date")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Due Date
                      {sortField === "due_date" ? (
                        sortDir === "asc" ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )
                      ) : (
                        <ChevronUp className="h-3 w-3 text-gray-300" />
                      )}
                    </span>
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500">Actions</th>
                  {OPTIONAL_COLUMNS.filter((c) => visibleOptionalCols.has(c.key)).map((col) => (
                    <th
                      key={col.key}
                      className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700"
                      onClick={() => handleSort(col.key)}
                    >
                      <span className="inline-flex items-center gap-1">
                        {col.label}
                        {sortField === col.key ? (
                          sortDir === "asc" ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )
                        ) : (
                          <ChevronUp className="h-3 w-3 text-gray-300" />
                        )}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {groupedItems.map((group) => {
                  // Use procurement master due_date (overall), not individual task due_dates
                  const pmDueDate = group.items[0]?.pm_due_date;
                  const earliestDue = pmDueDate || null;

                  // Days pending from workflow creation date (YYYY-MM-DD string)
                  const wfCreated = group.items[0]?.workflow_created_at;
                  const daysPending = (() => {
                    if (!wfCreated) return 0;
                    const [y, m, d] = wfCreated.split("-").map(Number);
                    const createdDay = new Date(y, m - 1, d);
                    const now = new Date();
                    const todayDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                    return Math.max(0, Math.floor((todayDay.getTime() - createdDay.getTime()) / 86400000));
                  })();

                  const isOverdue = earliestDue && (() => { const [y,m,d] = earliestDue.split("-"); return new Date(+y, +m-1, +d) < new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()); })();

                  return (
                    <tr key={group.workflow_id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-2.5 w-[600px] min-w-[600px]">
                        <Link to={`/upload?edit=${group.workflow_id}`} className="font-medium text-blue-700 hover:text-blue-900 hover:underline">
                          {group.workflow_name}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${group.completedCount === group.totalTaskCount && group.totalTaskCount > 0 ? "bg-green-500" : "bg-blue-600"}`}
                              style={{ width: `${group.totalTaskCount > 0 ? (group.completedCount / group.totalTaskCount) * 100 : 0}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-600">{group.completedCount}/{group.totalTaskCount}</span>
                          {(() => {
                            const isAct = (i: OpenItem) => i.status === "Open" || i.status === "In Progress" || i.status === "Pending Approval";
                            const at = (blueprintCategories.length ? group.items.find((i) => isAct(i) && blueprintCategories.includes(i.category_name)) : null) || group.items.find(isAct);
                            if (!at?.owner_name) return null;
                            const activeCount = group.items.filter(isAct).length;
                            return <span className="text-xs text-gray-400 truncate max-w-[120px]">{at.owner_name}{activeCount > 1 ? ` +${activeCount - 1}` : ""}</span>;
                          })()}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        {group.flowagentWorkflowId ? (
                          <a
                            href={`${FLOWAGENT_APP_URL}/workflow-manager-edit/${group.flowagentWorkflowId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800"
                          >
                            #{group.flowagentWorkflowId}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-sm text-gray-400">{"\u2014"}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {wfCreated ? (
                          <span
                            className={`text-sm font-medium ${
                              isOverdue ? "text-red-600" : "text-gray-600"
                            }`}
                          >
                            {daysPending}d
                          </span>
                        ) : (
                          "\u2014"
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-sm ${isOverdue ? "text-red-600 font-medium" : "text-gray-600"}`}>
                          {earliestDue ? (() => { const [y,m,d] = earliestDue.split("-"); return new Date(+y, +m-1, +d).toLocaleDateString(); })() : "\u2014"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openComments(group)}
                            className="relative rounded p-1 text-gray-500 hover:bg-blue-50 hover:text-blue-600"
                            title="Comments"
                          >
                            <MessageSquare className="h-4 w-4" />
                            {group.commentCount > 0 && (
                              <span
                                className={`absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
                                  group.hasUnreadComments ? "bg-red-500" : "bg-gray-400"
                                }`}
                              >
                                {group.hasUnreadComments ? group.unreadCommentCount : group.commentCount}
                              </span>
                            )}
                          </button>
                          <button
                            onClick={() => openFormView(group.workflow_id, group.workflow_name)}
                            className="rounded p-1 text-blue-600 hover:bg-blue-50"
                            title="View Details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      {OPTIONAL_COLUMNS.filter((c) => visibleOptionalCols.has(c.key)).map((col) => {
                        const item = group.items[0] as unknown as Record<string, unknown>;
                        const val = item[col.key];
                        const isDate = col.key.includes("date");
                        const isNotes = col.key === "notes_action_items";
                        return (
                          <td
                            key={col.key}
                            className={`px-4 py-2.5 text-sm text-gray-600 ${isNotes ? "max-w-[350px] min-w-[250px]" : "whitespace-nowrap"}`}
                            title={isNotes && val ? String(val) : undefined}
                          >
                            {isNotes ? (
                              <div className="line-clamp-2">{val ? String(val) : "\u2014"}</div>
                            ) : val ? (
                              isDate ? (
                                new Date(String(val)).toLocaleDateString()
                              ) : (
                                String(val)
                              )
                            ) : (
                              "\u2014"
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > 0 &&
          (() => {
            const pageNums: (number | "...")[] = [];
            pageNums.push(1);
            if (page > 3) pageNums.push("...");
            for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pageNums.push(i);
            if (page < totalPages - 2) pageNums.push("...");
            if (totalPages > 1) pageNums.push(totalPages);
            return (
              <div className="flex items-center justify-between border-t border-gray-200 px-4 py-2 flex-shrink-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs text-gray-500">
                    Page {page} of {totalPages} ({total} requests)
                  </p>
                  {Object.values(advFilters).some(Boolean) && (
                    <button
                      onClick={() => {
                        setAdvFilters({});
                        setPage(1);
                      }}
                      className="rounded border border-gray-300 bg-white px-2 py-0.5 text-xs text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    >
                      Clear Filters
                    </button>
                  )}
                  <select
                    value={perPage}
                    onChange={(e) => setPerPage(Number(e.target.value))}
                    className="rounded border border-gray-300 bg-white px-1 py-0.5 text-xs text-gray-700"
                  >
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={500}>500</option>
                    <option value={1000}>1000</option>
                  </select>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="flex items-center gap-1 rounded border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3 w-3" />
                    Prev
                  </button>
                  {pageNums.map((p, idx) =>
                    p === "..." ? (
                      <span key={`ellipsis-${idx}`} className="flex items-center px-1 text-xs text-gray-400">
                        ...
                      </span>
                    ) : (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`rounded border px-2 py-1 text-xs font-medium ${
                          p === page ? "border-blue-600 bg-blue-600 text-white" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {p}
                      </button>
                    ),
                  )}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="flex items-center gap-1 rounded border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })()}
      </div>

      <SlidePanel isOpen={viewPanelOpen} onClose={() => setViewPanelOpen(false)} title={viewTitle || "Request Details"} width="xl">
        {viewLoading ? (
          <p className="text-sm text-gray-500 py-8 text-center">Loading...</p>
        ) : Object.keys(viewFields).length === 0 ? (
          <p className="text-sm text-gray-400 py-8 text-center italic">No data available.</p>
        ) : (
          <>
            <FormReadOnlyView fields={viewFields} />
            {viewDocuments.length > 0 && (
              <div className="border-t border-gray-200 mt-4 pt-4">
                <DocumentList documents={viewDocuments} readOnly />
              </div>
            )}
          </>
        )}
      </SlidePanel>

      <SlidePanel isOpen={commentPanelOpen} onClose={closeComments} title="Comments" width="lg">
        {commentWorkflowId && <CommentsPanel workflowId={commentWorkflowId} workflowOwnerId={commentOwnerId} workflowOwnerName={commentOwnerName} />}
      </SlidePanel>

      <AdvancedFilterPanel
        isOpen={advFilterOpen}
        onClose={() => setAdvFilterOpen(false)}
        currentFilters={advFilters}
        onApply={(f) => {
          setAdvFilters(f);
          setPage(1);
        }}
        onClear={() => {
          setAdvFilters({});
          setPage(1);
        }}
      />
    </div>
  );
}
