import { useMemo } from "react";
import { Link } from "react-router-dom";
import { History } from "lucide-react";
import { useWorkflows } from "../hooks/useWorkflow";
import { WorkflowStatus } from "../types/workflow";
import { usePageTitle } from "../hooks/usePageTitle";

export function RequesterHistory() {
  const { workflows, loading, error } = useWorkflows();
  usePageTitle("History");

  const completedWorkflows = useMemo(
    () => workflows.filter((w) => w.status === WorkflowStatus.CLOSED),
    [workflows]
  );

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      <div className="flex items-center gap-2 mb-3 flex-shrink-0">
        <History className="h-5 w-5 text-green-600" />
        <h1 className="text-lg font-bold text-gray-900">Submission History</h1>
        {!loading && (
          <span className="text-xs text-gray-500">({completedWorkflows.length})</span>
        )}
      </div>

      <div className="rounded-lg bg-white shadow-sm border border-gray-200 flex-1 flex flex-col min-h-0">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-red-600">{error}</div>
        ) : completedWorkflows.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            No completed submissions yet.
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
                    Status
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-500">
                    Submitted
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
                {completedWorkflows.map((wf) => (
                  <tr
                    key={wf.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-gray-900">
                        {wf.name}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
                        Completed
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-sm text-gray-600">
                      {new Date(wf.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-2.5 text-sm text-gray-600">
                      {(wf.due_date || wf.end_date)
                        ? new Date((wf.due_date || wf.end_date)!).toLocaleDateString()
                        : "\u2014"}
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
