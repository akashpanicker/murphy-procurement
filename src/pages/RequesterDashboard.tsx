import { useMemo } from "react";
import { Link } from "react-router-dom";
import { LayoutDashboard, Clock, CheckCircle, FileText } from "lucide-react";
import { useWorkflows } from "../hooks/useWorkflow";
import { WorkflowStatus } from "../types/workflow";
import { StatusBadge } from "../components/common/StatusBadge";
import type { TaskStatus } from "../types/workflow";

interface SummaryCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}

function SummaryCard({ title, value, icon, color }: SummaryCardProps) {
  return (
    <div className="rounded-lg bg-white p-5 shadow-sm border border-gray-200">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${color}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

export function RequesterDashboard() {
  const { workflows, loading } = useWorkflows();

  const activeWorkflows = useMemo(
    () => workflows.filter((w) => w.status !== WorkflowStatus.CLOSED),
    [workflows],
  );

  const completedCount = useMemo(
    () => workflows.filter((w) => w.status === WorkflowStatus.CLOSED).length,
    [workflows],
  );

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mb-4 flex-shrink-0">
        <SummaryCard
          title="Total Requests"
          value={loading ? "\u2014" : String(workflows.length)}
          icon={<FileText className="h-5 w-5 text-blue-600" />}
          color="bg-blue-50"
        />
        <SummaryCard
          title="Active"
          value={loading ? "\u2014" : String(activeWorkflows.length)}
          icon={<Clock className="h-5 w-5 text-yellow-600" />}
          color="bg-yellow-50"
        />
        <SummaryCard
          title="Completed"
          value={loading ? "\u2014" : String(completedCount)}
          icon={<CheckCircle className="h-5 w-5 text-green-600" />}
          color="bg-green-50"
        />
        <SummaryCard
          title="In Progress"
          value={loading ? "\u2014" : String(activeWorkflows.filter((w) => w.status === WorkflowStatus.PUBLISHED).length)}
          icon={<LayoutDashboard className="h-5 w-5 text-cyan-600" />}
          color="bg-cyan-50"
        />
      </div>

      {/* Active requests table */}
      <div className="rounded-lg bg-white shadow-sm border border-gray-200 flex-1 flex flex-col min-h-0">
        <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50 flex-shrink-0">
          <h2 className="text-sm font-semibold text-gray-900">Active Requests</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
        ) : activeWorkflows.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            No active requests. Upload documents to get started.
          </div>
        ) : (
          <div className="overflow-auto flex-1">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-gray-50 z-10">
                <tr className="border-b border-gray-200">
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500">
                    Request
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
                {activeWorkflows.map((wf) => {
                  const days = wf.days_pending ?? 0;
                  const dueDate = wf.due_date || wf.end_date;
                  const isOverdue = dueDate && new Date(dueDate) < new Date();

                  return (
                    <tr
                      key={wf.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-2.5">
                        <Link
                          to={`/workflow/${wf.id}`}
                          className="font-medium text-blue-700 hover:text-blue-900 hover:underline"
                        >
                          {wf.name}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">
                        {wf.current_step ? (
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={(wf.current_step === "Completed" ? "Completed" : "In Progress") as TaskStatus} />
                            <span className="text-xs text-gray-600">{wf.current_step}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">{"\u2014"}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-sm text-gray-700">
                        {wf.current_owner ?? "\u2014"}
                      </td>
                      <td className="px-4 py-2.5">
                        {wf.current_step ? (
                          <span
                            className={`text-sm font-medium ${
                              days > 5
                                ? "text-red-600"
                                : days > 2
                                  ? "text-orange-600"
                                  : "text-gray-600"
                            }`}
                          >
                            {days}d
                          </span>
                        ) : (
                          "\u2014"
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`text-sm ${
                            isOverdue ? "text-red-600 font-medium" : "text-gray-600"
                          }`}
                        >
                          {dueDate ? new Date(dueDate).toLocaleDateString() : "\u2014"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <Link
                          to={`/workflow/${wf.id}`}
                          className="text-sm font-medium text-blue-600 hover:text-blue-700"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
