import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  FileText,
  User,
  CalendarDays,
  CalendarClock,
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  ExternalLink,
  MessageSquare,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  Send,
  FileSpreadsheet,
} from "lucide-react";
import { ColumnSelector, type OptionalColumnKey } from "../components/dashboard/ColumnSelector";
import { AdvancedFilterPanel, type AdvancedFilters } from "../components/dashboard/AdvancedFilterPanel";
import { usePageTitle } from "../hooks/usePageTitle";
import { useAuth } from "../hooks/useAuth";
import { workflowService, type DashboardStats, type OpenItem, type OpenItemsResponse } from "../services/workflowService";
import { SlidePanel } from "../components/common/SlidePanel";
import { SapAutoFillPanel } from "../components/dashboard/SapAutoFillPanel";
import { FormReadOnlyView } from "../components/documents/FormReadOnlyView";
import { CommentsPanel } from "../components/workflow/CommentsPanel";
import { DocumentList } from "../components/documents/DocumentList";
import { documentService } from "../services/documentService";
import { TaskStatus } from "../types/workflow";
import type { Document } from "../types/document";

type FilterType = "all" | "my" | "submitted" | "due_today" | "due_week";

interface SummaryCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  color: string;
  active?: boolean;
  onClick?: () => void;
}

function SummaryCard({ title, value, icon, color, active, onClick }: SummaryCardProps) {
  return (
    <button
      onClick={onClick}
      className={`w-full rounded-lg px-3 py-2 shadow-sm border transition-all text-left ${
        active ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500" : "border-gray-200 bg-white hover:shadow-md hover:border-gray-300"
      }`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-medium text-gray-500 uppercase tracking-wide">{title}</p>
          <p className="text-xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${color}`}>{icon}</div>
      </div>
    </button>
  );
}

const FLOWAGENT_APP_URL = import.meta.env.VITE_FLOWAGENT_APP_URL || "";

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

export function Dashboard() {
  const navigate = useNavigate();
  const { hasScreenAccess } = useAuth();
  usePageTitle("Procurement List");

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  // Open items state
  const [data, setData] = useState<OpenItemsResponse | null>(null);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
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

  const [visibleOptionalCols, setVisibleOptionalCols] = useState<Set<OptionalColumnKey>>(new Set());
  const [advFilterOpen, setAdvFilterOpen] = useState(false);
  const [advFilters, setAdvFilters] = useState<AdvancedFilters>({});
  const [sortField, setSortField] = useState<string>("workflow_id");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [syncing, setSyncing] = useState(false);
  const [sapPanelOpen, setSapPanelOpen] = useState(false);
  const syncControllerRef = useRef<AbortController | null>(null);

  // Form view panel state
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

  const openFormView = async (workflowId: number, name: string) => {
    setViewTitle(name);
    setViewPanelOpen(true);
    setViewLoading(true);
    setViewDocuments([]);
    try {
      const [data, docs] = await Promise.all([
        workflowService.getProcurementData(workflowId),
        documentService.getByWorkflow(workflowId).catch(() => []),
      ]);
      const fields: Record<string, string> = {};
      for (const [k, v] of Object.entries(data)) {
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

  // Date filters
  const now = new Date();
  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [filterMonth, setFilterMonth] = useState(0); // 0 = all months
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await workflowService.getDashboardStats();
        setStats(data);
      } catch (err) {
        console.error("Failed to fetch dashboard stats:", err);
      } finally {
        setStatsLoading(false);
      }
    };
    fetchStats();
  }, []);

  const fetchItems = useCallback(async () => {
    setItemsLoading(true);
    try {
      const result = await workflowService.getOpenItems({
        search: searchQuery || undefined,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        filter_type: activeFilter !== "all" ? activeFilter : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        year: !dateFrom && !dateTo ? filterYear : undefined,
        month: !dateFrom && !dateTo && filterMonth ? filterMonth : undefined,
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
      setItemsLoading(false);
    }
  }, [searchQuery, statusFilter, activeFilter, page, perPage, filterYear, filterMonth, dateFrom, dateTo, advFilters, sortField, sortDir]);

  const closeComments = useCallback(() => {
    setCommentPanelOpen(false);
    setCommentWorkflowId(null);
    // Re-fetch items to update read status/counts
    fetchItems();
  }, [fetchItems]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // Auto-refresh to catch background FlowAgent workflow creation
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

  const loading = statsLoading;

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
      // Use the backend-provided aggregate counts (consistent across all items in a workflow)
      if (item.total_tasks > group.totalTaskCount) {
        group.totalTaskCount = item.total_tasks;
      }
      if (item.completed_tasks > group.completedCount) {
        group.completedCount = item.completed_tasks;
      }
      if (item.comment_count > group.commentCount) {
        group.commentCount = item.comment_count;
      }
      if (item.flowagent_workflow_id) {
        group.flowagentWorkflowId = item.flowagent_workflow_id;
      }
    }
    return Array.from(map.values());
  }, [items]);

  const handleFilterChange = (filter: FilterType) => {
    setActiveFilter(filter);
    setPage(1);
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const statusOptions = ["Open", "In Progress", "Completed"];

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      <h1 className="text-xl font-bold text-gray-900 mb-4">Procurement Dashboard</h1>
      {/* Summary cards + New Request button */}
      <div className="mb-4 flex-shrink-0">
        <div className={`grid grid-cols-2 gap-3 ${hasScreenAccess("/admin/sap-sheet") ? "sm:grid-cols-6" : "sm:grid-cols-5"}`}>
          <SummaryCard
            title="Total Requests"
            value={loading ? "\u2014" : String(stats?.total_requests ?? total)}
            icon={<FileText className="h-4 w-4 text-blue-600" />}
            color="bg-blue-50"
            active={activeFilter === "all"}
            onClick={() => handleFilterChange("all")}
          />
          <SummaryCard
            title="Assigned to Me"
            value={loading ? "\u2014" : String(stats?.assigned_to_me ?? 0)}
            icon={<User className="h-4 w-4 text-purple-600" />}
            color="bg-purple-50"
            active={activeFilter === "my"}
            onClick={() => handleFilterChange("my")}
          />
          <SummaryCard
            title="Submitted by Me"
            value={loading ? "\u2014" : String(stats?.submitted_by_me ?? 0)}
            icon={<Send className="h-4 w-4 text-indigo-600" />}
            color="bg-indigo-50"
            active={activeFilter === "submitted"}
            onClick={() => handleFilterChange("submitted")}
          />
          <SummaryCard
            title="Due Today"
            value={loading ? "\u2014" : String(stats?.due_today ?? 0)}
            icon={<CalendarDays className="h-4 w-4 text-red-600" />}
            color="bg-red-50"
            active={activeFilter === "due_today"}
            onClick={() => handleFilterChange("due_today")}
          />
          <SummaryCard
            title="Due This Week"
            value={loading ? "\u2014" : String(stats?.due_this_week ?? stats?.this_week_due ?? 0)}
            icon={<CalendarClock className="h-4 w-4 text-orange-600" />}
            color="bg-orange-50"
            active={activeFilter === "due_week"}
            onClick={() => handleFilterChange("due_week")}
          />
          {hasScreenAccess("/admin/sap-sheet") && (
            <SummaryCard
              title="SAP Auto-Fill"
              value=""
              icon={<FileSpreadsheet className="h-4 w-4 text-emerald-600" />}
              color="bg-emerald-50"
              active={false}
              onClick={() => setSapPanelOpen(true)}
            />
          )}
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-1.5 mb-3 flex-shrink-0 flex-wrap">
        <div className="relative w-[140px] xl:w-[180px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search requests..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full h-9 rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <button
          onClick={() => {
            const wfIds = [...new Set((data?.items || []).map((i) => i.workflow_id))];
            handleSyncStatus(wfIds, true); // force=true for manual refresh
          }}
          disabled={syncing}
          className="flex h-9 items-center gap-1 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          title="Sync FlowAgent statuses"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
        </button>
        <div className="relative">
          <span className="absolute -top-2 left-2 bg-white px-1 text-[11px] text-gray-500">Status</span>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-auto h-9 rounded-lg border border-gray-300 bg-white px-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            {statusOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        {/* 
        <div className="relative">
          <span className="absolute -top-2 left-2 bg-white px-1 text-[11px] text-gray-500">Year</span>
          <select
            value={filterYear}
            onChange={(e) => {
              setFilterYear(Number(e.target.value));
              setDateFrom("");
              setDateTo("");
              setPage(1);
            }}
            className="h-9 rounded-lg border border-gray-300 bg-white px-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          >
            {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 8 + i).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <div className="relative">
          <span className="absolute -top-2 left-2 bg-white px-1 text-[11px] text-gray-500">Months</span>
          <select
            value={filterMonth}
            onChange={(e) => {
              setFilterMonth(Number(e.target.value));
              setDateFrom("");
              setDateTo("");
              setPage(1);
            }}
            className="h-9 rounded-lg border border-gray-300 bg-white px-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          >
            <option value={0}>All Months</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2000, m - 1).toLocaleString("default", { month: "short" })}
              </option>
            ))}
          </select>
        </div>
        */}
        <div className="relative">
          <span className="absolute -top-2 left-2 bg-white px-1 text-[11px] text-gray-500">Start Date</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-gray-300 bg-white px-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            title="From date"
          />
        </div>
        <div className="relative">
          <span className="absolute -top-2 left-2 bg-white px-1 text-[11px] text-gray-500">End Date</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-gray-300 bg-white px-1.5 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            title="To date"
          />
        </div>
        {/* 
        <div className="relative">
          <span className="absolute -top-2 left-2 bg-white px-1 text-[11px] text-gray-500">Date Range</span>
          <button
            onClick={() => {
              const d = new Date();
              d.setDate(d.getDate() - 30);
              setDateFrom(d.toISOString().split("T")[0]);
              setDateTo(new Date().toISOString().split("T")[0]);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-700 hover:bg-gray-50 whitespace-nowrap"
          >
            Last 30 Days
          </button>
        </div>
        */}
        <button
          onClick={() => setAdvFilterOpen(true)}
          className={`flex h-9 items-center gap-1 rounded-lg border px-2 text-sm ${
            Object.values(advFilters).some(Boolean)
              ? "border-blue-500 bg-blue-50 text-blue-700"
              : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
          }`}
          title="Advanced Filters"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Advanced Filters
          {Object.values(advFilters).some(Boolean) && (
            <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
              {Object.values(advFilters).filter(Boolean).length}
            </span>
          )}
        </button>
        <ColumnSelector visibleCols={visibleOptionalCols} onChange={setVisibleOptionalCols} />
        {(dateFrom || dateTo || statusFilter !== "ALL" || filterMonth !== 0 || filterYear !== now.getFullYear() || Object.values(advFilters).some(Boolean)) && (
          <button
            onClick={() => {
              setDateFrom("");
              setDateTo("");
              setStatusFilter("ALL");
              setFilterYear(now.getFullYear());
              setFilterMonth(0);
              setAdvFilters({});
              setPage(1);
            }}
            className="text-sm text-blue-600 hover:text-blue-800 whitespace-nowrap flex-shrink-0"
          >
            Clear Filters
          </button>
        )}
        <button
          onClick={() => navigate("/upload")}
          className="ml-auto flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Create New Request
        </button>
      </div>

      {/* Table */}
      <div className="rounded-lg bg-white shadow-sm border border-gray-200 flex-1 flex flex-col min-h-0">
        {!data && itemsLoading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
        ) : groupedItems.length === 0 && !itemsLoading ? (
          <div className="p-8 text-center text-sm text-gray-500">No items found.</div>
        ) : (
          <div className={`overflow-auto flex-1 ${itemsLoading ? "opacity-50 pointer-events-none" : ""}`}>
            {syncing && (
              <div className="h-0.5 w-full bg-gray-200 overflow-hidden">
                <div className="h-full w-1/3 bg-blue-600 rounded-full" style={{ animation: "shimmer 1.5s infinite linear" }} />
              </div>
            )}
            <style>{`@keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(400%); } }`}</style>
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-gray-50 z-10">
                <tr className="border-b border-gray-200">
                  <th
                    className="whitespace-nowrap w-[600px] min-w-[600px] px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700"
                    onClick={() => handleSort("workflow_name")}
                  >
                    <span className="inline-flex items-center gap-1">
                      Request ({total})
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
                  {visibleOptionalCols.has("priority") && (<th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700" onClick={() => handleSort("priority")}><span className="inline-flex items-center gap-1">Priority {sortField === "priority" ? (sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />) : <ChevronUp className="h-3 w-3 text-gray-300" />}</span></th>)}
                  {visibleOptionalCols.has("assigned_to") && (<th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700" onClick={() => handleSort("assigned_to")}><span className="inline-flex items-center gap-1">Assigned To {sortField === "assigned_to" ? (sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />) : <ChevronUp className="h-3 w-3 text-gray-300" />}</span></th>)}
                  {visibleOptionalCols.has("requestor") && (<th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700" onClick={() => handleSort("requestor")}><span className="inline-flex items-center gap-1">Requestor {sortField === "requestor" ? (sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />) : <ChevronUp className="h-3 w-3 text-gray-300" />}</span></th>)}
                  {visibleOptionalCols.has("vendor_name") && (<th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700" onClick={() => handleSort("vendor_name")}><span className="inline-flex items-center gap-1">Vendor {sortField === "vendor_name" ? (sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />) : <ChevronUp className="h-3 w-3 text-gray-300" />}</span></th>)}
                  {visibleOptionalCols.has("follow_up_date") && (<th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700" onClick={() => handleSort("follow_up_date")}><span className="inline-flex items-center gap-1">Follow-up {sortField === "follow_up_date" ? (sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />) : <ChevronUp className="h-3 w-3 text-gray-300" />}</span></th>)}
                  {visibleOptionalCols.has("request_start_date") && (<th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700" onClick={() => handleSort("request_start_date")}><span className="inline-flex items-center gap-1">Start Date {sortField === "request_start_date" ? (sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />) : <ChevronUp className="h-3 w-3 text-gray-300" />}</span></th>)}
                  {visibleOptionalCols.has("triage_date") && (<th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700" onClick={() => handleSort("triage_date")}><span className="inline-flex items-center gap-1">Triage {sortField === "triage_date" ? (sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />) : <ChevronUp className="h-3 w-3 text-gray-300" />}</span></th>)}
                  {visibleOptionalCols.has("notes_action_items") && (
                    <th
                      className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 cursor-pointer select-none hover:text-gray-700"
                      onClick={() => handleSort("notes_action_items")}
                    >
                      <span className="inline-flex items-center gap-1">
                        Notes
                        {sortField === "notes_action_items" ? (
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
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {groupedItems.map((group) => {
                  // Use procurement master due_date (overall), not individual task due_dates
                  const pmDueDate = group.items[0]?.pm_due_date;
                  const earliestDue = pmDueDate || null;

                  // Find current active task — prefer tasks from current blueprint categories
                  const isActive = (i: OpenItem) => i.status === TaskStatus.OPEN || i.status === TaskStatus.IN_PROGRESS || i.status === TaskStatus.PENDING_APPROVAL;
                  const activeTask = (blueprintCategories.length
                    ? group.items.find((i) => isActive(i) && blueprintCategories.includes(i.category_name))
                    : null
                  ) || group.items.find(isActive);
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
                          {activeTask?.owner_name && (() => {
                            const activeCount = group.items.filter(isActive).length;
                            return <span className="text-xs text-gray-400 truncate max-w-[120px]">{activeTask.owner_name}{activeCount > 1 ? ` +${activeCount - 1}` : ""}</span>;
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
                        {wfCreated && !(group.completedCount === group.totalTaskCount && group.totalTaskCount > 0) ? (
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
                      {visibleOptionalCols.has("priority") && (<td className="whitespace-nowrap px-4 py-2.5 text-sm text-gray-600">{group.items[0]?.priority ?? "\u2014"}</td>)}
                      {visibleOptionalCols.has("assigned_to") && (<td className="whitespace-nowrap px-4 py-2.5 text-sm text-gray-600">{group.items[0]?.assigned_to ?? "\u2014"}</td>)}
                      {visibleOptionalCols.has("requestor") && (<td className="whitespace-nowrap px-4 py-2.5 text-sm text-gray-600">{group.items[0]?.requestor ?? "\u2014"}</td>)}
                      {visibleOptionalCols.has("vendor_name") && (<td className="whitespace-nowrap px-4 py-2.5 text-sm text-gray-600">{group.items[0]?.vendor_name ?? "\u2014"}</td>)}
                      {visibleOptionalCols.has("follow_up_date") && (<td className="whitespace-nowrap px-4 py-2.5 text-sm text-gray-600">{group.items[0]?.follow_up_date ?? "\u2014"}</td>)}
                      {visibleOptionalCols.has("request_start_date") && (<td className="whitespace-nowrap px-4 py-2.5 text-sm text-gray-600">{group.items[0]?.request_start_date ?? "\u2014"}</td>)}
                      {visibleOptionalCols.has("triage_date") && (<td className="whitespace-nowrap px-4 py-2.5 text-sm text-gray-600">{group.items[0]?.triage_date ?? "\u2014"}</td>)}
                      {visibleOptionalCols.has("notes_action_items") && (<td className="max-w-[350px] min-w-[250px] px-4 py-2.5 text-sm text-gray-600" title={group.items[0]?.notes_action_items ?? ""}><div className="line-clamp-2">{group.items[0]?.notes_action_items ?? "\u2014"}</div></td>)}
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

      <SapAutoFillPanel
        isOpen={sapPanelOpen}
        onClose={() => setSapPanelOpen(false)}
        onApplied={() => fetchItems()}
      />
    </div>
  );
}
