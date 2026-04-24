import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FileText,
  User,
  CalendarDays,
  CalendarClock,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Eye,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useWorkflows } from "../hooks/useWorkflow";
import {
  workflowService,
  type DashboardStats,
  type OpenItem,
  type OpenItemsResponse,
} from "../services/workflowService";
import { StatusBadge } from "../components/common/StatusBadge";
import { TaskStatus } from "../types/workflow";

type FilterType = "all" | "my" | "due_today" | "due_week";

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
      className={`w-full rounded-lg p-4 shadow-sm border transition-all text-left ${
        active
          ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
          : "border-gray-200 bg-white hover:shadow-md hover:border-gray-300"
      }`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{title}</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${color}`}>
          {icon}
        </div>
      </div>
    </button>
  );
}

interface WorkflowGroup {
  workflow_id: number;
  workflow_name: string;
  items: OpenItem[];
  completedCount: number;
  totalTaskCount: number;
  commentCount: number;
  hasUnreadComments: boolean;
}

export function Dashboard() {
  const { user } = useAuth();
  const { workflows, loading: wfLoading } = useWorkflows();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  // Open items state
  const [data, setData] = useState<OpenItemsResponse | null>(null);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const perPage = 20;
  const [expandedWorkflows, setExpandedWorkflows] = useState<Set<number>>(new Set());

  // Date filters
  const now = new Date();
  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [filterMonth, setFilterMonth] = useState(now.getMonth() + 1);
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
        month: !dateFrom && !dateTo ? filterMonth : undefined,
        page,
        per_page: perPage,
      });
      setData(result);
    } catch {
      // silently fail
    } finally {
      setItemsLoading(false);
    }
  }, [searchQuery, statusFilter, activeFilter, page, filterYear, filterMonth, dateFrom, dateTo]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loading = wfLoading || statsLoading;

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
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
          hasUnreadComments: item.has_unread_comments ?? false,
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
    }
    return Array.from(map.values());
  }, [items]);

  const toggleExpand = (workflowId: number) => {
    setExpandedWorkflows((prev) => {
      const next = new Set(prev);
      if (next.has(workflowId)) next.delete(workflowId);
      else next.add(workflowId);
      return next;
    });
  };

  const handleFilterChange = (filter: FilterType) => {
    setActiveFilter(filter);
    setPage(1);
  };

  const statusOptions = [
    TaskStatus.DEPENDENT,
    TaskStatus.OPEN,
    TaskStatus.IN_PROGRESS,
    TaskStatus.PENDING_APPROVAL,
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mb-4 flex-shrink-0">
        <SummaryCard
          title="Total Requests"
          value={loading ? "\u2014" : String(stats?.total_requests ?? workflows.length)}
          icon={<FileText className="h-4 w-4 text-blue-600" />}
          color="bg-blue-50"
          active={activeFilter === "all"}
          onClick={() => handleFilterChange("all")}
        />
        <SummaryCard
          title="My Requests"
          value={
            loading
              ? "\u2014"
              : String(
                  stats?.my_requests ??
                    workflows.filter((w) => w.owner_id === user?.id).length
                )
          }
          icon={<User className="h-4 w-4 text-purple-600" />}
          color="bg-purple-50"
          active={activeFilter === "my"}
          onClick={() => handleFilterChange("my")}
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
      </div>

      {/* Filter bar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center mb-3 flex-shrink-0 flex-wrap">
        <div className="relative w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search requests..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-4 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          {statusOptions.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={filterYear}
          onChange={(e) => { setFilterYear(Number(e.target.value)); setDateFrom(""); setDateTo(""); setPage(1); }}
          className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
        >
          {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 8 + i).map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <select
          value={filterMonth}
          onChange={(e) => { setFilterMonth(Number(e.target.value)); setDateFrom(""); setDateTo(""); setPage(1); }}
          className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>
              {new Date(2000, m - 1).toLocaleString("default", { month: "short" })}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          title="From date"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          title="To date"
        />
        <button
          onClick={() => {
            const d = new Date();
            d.setDate(d.getDate() - 30);
            setDateFrom(d.toISOString().split("T")[0]);
            setDateTo(new Date().toISOString().split("T")[0]);
            setPage(1);
          }}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 whitespace-nowrap"
        >
          Last 30 Days
        </button>
        {(dateFrom || dateTo) && (
          <button
            onClick={() => { setDateFrom(""); setDateTo(""); setPage(1); }}
            className="text-xs text-blue-600 hover:text-blue-800 whitespace-nowrap"
          >
            Clear dates
          </button>
        )}
        {!itemsLoading && (
          <span className="text-xs text-gray-500 whitespace-nowrap">
            {total} requests
          </span>
        )}
      </div>

      {/* Table */}
      <div className="rounded-lg bg-white shadow-sm border border-gray-200 flex-1 flex flex-col min-h-0">
        {itemsLoading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
        ) : groupedItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            No items found.
          </div>
        ) : (
          <div className="overflow-auto flex-1">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-gray-50 z-10">
                <tr className="border-b border-gray-200">
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500 w-8" />
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500">
                    Request / Task
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500">
                    Current Step
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500">
                    Pending With
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500">
                    Days
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500">
                    Due Date
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {groupedItems.map((group) => {
                  const isExpanded = expandedWorkflows.has(group.workflow_id);
                  const dueDates = group.items
                    .map((i) => i.due_date)
                    .filter(Boolean) as string[];
                  const earliestDue = dueDates.length > 0 ? dueDates.sort()[0] : null;

                  // Find current active task for this group
                  const activeTask = group.items.find(
                    (i) =>
                      i.status === TaskStatus.OPEN ||
                      i.status === TaskStatus.IN_PROGRESS ||
                      i.status === TaskStatus.PENDING_APPROVAL
                  );
                  const daysPending = activeTask?.created_at
                    ? Math.floor(
                        (Date.now() - new Date(activeTask.created_at).getTime()) /
                          (1000 * 60 * 60 * 24)
                      )
                    : 0;

                  const isOverdue = earliestDue && new Date(earliestDue) < new Date();

                  return (
                    <React.Fragment key={group.workflow_id}>
                      <tr
                        className="bg-gray-50/50 hover:bg-gray-100 transition-colors"
                      >
                        <td
                          className="px-4 py-2.5 cursor-pointer"
                          onClick={() => toggleExpand(group.workflow_id)}
                        >
                          <ChevronDown
                            className={`h-4 w-4 text-gray-400 transition-transform ${
                              isExpanded ? "" : "-rotate-90"
                            }`}
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/workflow/${group.workflow_id}`}
                              className="font-semibold text-blue-700 text-sm hover:text-blue-900 hover:underline"
                            >
                              {group.workflow_name}
                            </Link>
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                              {group.items.length} tasks
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          {activeTask ? (
                            <div
                              className="space-y-1"
                              title={`${activeTask.name}\nStatus: ${activeTask.status}\nOwner: ${activeTask.owner_name ?? "—"}\nCategory: ${activeTask.category_name}`}
                            >
                              <div className="flex items-center gap-1.5">
                                <StatusBadge status={activeTask.status as TaskStatus} />
                                <span className="text-xs text-gray-600">
                                  {activeTask.category_name}
                                </span>
                              </div>
                              {group.totalTaskCount > 0 && (
                                <div className="flex items-center gap-1.5">
                                  <div className="h-1.5 flex-1 rounded-full bg-gray-200" style={{ minWidth: 60 }}>
                                    <div
                                      className="h-full rounded-full bg-green-500"
                                      style={{
                                        width: `${(group.completedCount / group.totalTaskCount) * 100}%`,
                                      }}
                                    />
                                  </div>
                                  <span className="text-[10px] text-gray-500 whitespace-nowrap">
                                    {group.completedCount}/{group.totalTaskCount} ({Math.round((group.completedCount / group.totalTaskCount) * 100)}%)
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">
                              {group.completedCount === group.totalTaskCount && group.totalTaskCount > 0
                                ? "Completed"
                                : "Waiting"}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-sm text-gray-700">
                            {activeTask?.owner_name ?? "\u2014"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          {activeTask ? (
                            <span
                              className={`text-sm font-medium ${
                                daysPending > 5
                                  ? "text-red-600"
                                  : daysPending > 2
                                    ? "text-orange-600"
                                    : "text-gray-600"
                              }`}
                            >
                              {daysPending}d
                            </span>
                          ) : (
                            "\u2014"
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`text-sm ${isOverdue ? "text-red-600 font-medium" : "text-gray-600"}`}
                          >
                            {earliestDue
                              ? new Date(earliestDue).toLocaleDateString()
                              : "\u2014"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1">
                            <Link
                              to={`/workflow/${group.workflow_id}`}
                              className="rounded p-1 text-blue-600 hover:bg-blue-50"
                              title="View Workflow"
                            >
                              <Eye className="h-4 w-4" />
                            </Link>
                            <Link
                              to={`/workflow/${group.workflow_id}?tab=comments`}
                              className="relative rounded p-1 text-gray-500 hover:bg-gray-100"
                              title="Comments"
                              onClick={() => workflowService.markCommentsRead(group.workflow_id).catch(() => {})}
                            >
                              <MessageSquare className="h-4 w-4" />
                              {group.commentCount > 0 && (
                                <span className={`absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white ${
                                  group.hasUnreadComments ? "bg-red-500" : "bg-gray-400"
                                }`}>
                                  {group.commentCount}
                                </span>
                              )}
                            </Link>
                          </div>
                        </td>
                      </tr>

                      {isExpanded &&
                        group.items.map((item) => {
                          const itemDays = item.created_at
                            ? Math.floor(
                                (Date.now() - new Date(item.created_at).getTime()) /
                                  (1000 * 60 * 60 * 24)
                              )
                            : 0;
                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-blue-50/30 transition-colors"
                            >
                              <td className="px-4 py-2" />
                              <td className="px-4 py-2">
                                <span className="pl-4 text-sm text-gray-700">
                                  {item.name}
                                </span>
                              </td>
                              <td className="px-4 py-2">
                                <StatusBadge status={item.status as TaskStatus} />
                              </td>
                              <td className="px-4 py-2 text-sm text-gray-600">
                                {item.owner_name ?? "\u2014"}
                              </td>
                              <td className="px-4 py-2">
                                <span className="text-xs text-gray-500">{itemDays}d</span>
                              </td>
                              <td className="px-4 py-2 text-sm text-gray-600">
                                {item.due_date
                                  ? new Date(item.due_date).toLocaleDateString()
                                  : "\u2014"}
                              </td>
                              <td className="px-4 py-2">
                                <Link
                                  to={`/workflow/${item.workflow_id}`}
                                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                                >
                                  Open
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > perPage && (
          <div className="flex items-center justify-between border-t border-gray-200 px-4 py-2 flex-shrink-0">
            <p className="text-xs text-gray-500">
              Page {page} of {totalPages} ({total} requests)
            </p>
            <div className="flex gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="flex items-center gap-1 rounded border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                <ChevronLeft className="h-3 w-3" />
                Prev
              </button>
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
        )}
      </div>
    </div>
  );
}
