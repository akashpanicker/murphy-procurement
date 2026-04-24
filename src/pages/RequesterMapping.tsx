import { useCallback, useEffect, useState } from "react";
import { Link2, Plus } from "lucide-react";
import { SlidePanel } from "../components/common/SlidePanel";
import { userService } from "../services/userService";
import { workflowService } from "../services/workflowService";
import { type User, type RequesterAdminMapping } from "../types/user";
import { type WorkflowConfig } from "../types/workflow";
import { UserRole } from "../types/auth";

export function RequesterMapping() {
  const [mappings, setMappings] = useState<RequesterAdminMapping[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [workflowConfigs, setWorkflowConfigs] = useState<WorkflowConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Panel state
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [formRequesterId, setFormRequesterId] = useState<string>("");
  const [formAdminId, setFormAdminId] = useState<string>("");
  const [formConfigId, setFormConfigId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [mappingsData, usersData, configsData] = await Promise.all([
        userService.getRequesterMappings(),
        userService.list(),
        workflowService.getWorkflowConfigs().catch(() => []),
      ]);
      setMappings(mappingsData);
      setUsers(usersData);
      setWorkflowConfigs(configsData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Requesters: users with REQUESTER role (check roles array)
  const requesters = users.filter((u) => {
    const roles = u.roles?.length ? u.roles : [u.role];
    return roles.includes(UserRole.REQUESTER) || roles.includes("REQUESTER");
  });

  // Admins: users with any category role or ADMIN
  const admins = users.filter((u) => {
    const roles = u.roles?.length ? u.roles : [u.role];
    return roles.some((r) =>
      ["ADMIN", "CONTRACTS", "BUYER", "REQUESTER_APPROVER", "VENDOR", "COST_CONTROLLER", "GOVERNANCE"].includes(r)
    );
  });

  const openAddPanel = () => {
    setFormRequesterId("");
    setFormAdminId("");
    setFormConfigId("");
    setIsPanelOpen(true);
  };

  const handleSubmit = async () => {
    if (!formRequesterId || !formAdminId) return;

    setSubmitting(true);
    try {
      await userService.createRequesterMapping({
        requester_id: Number(formRequesterId),
        admin_id: Number(formAdminId),
        workflow_config_id: formConfigId ? Number(formConfigId) : undefined,
      });
      setIsPanelOpen(false);
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create mapping");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (id: number) => {
    try {
      await userService.deleteRequesterMapping(id);
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete mapping");
    }
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link2 className="h-6 w-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900">Requester-Admin Mapping</h1>
        </div>
        <button
          onClick={openAddPanel}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Mapping
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Table */}
      <div className="rounded-lg bg-white shadow-sm border border-gray-200">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
        ) : mappings.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            No mappings configured yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">
                    Requester Name
                  </th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">
                    Requester Email
                  </th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">
                    Admin Name
                  </th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">
                    Admin Email
                  </th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">
                    Workflow Config
                  </th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {mappings.map((mapping) => (
                  <tr key={mapping.id} className="hover:bg-gray-50 transition-colors">
                    <td className="whitespace-nowrap px-6 py-4 text-gray-900">
                      {mapping.requester.name}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-gray-600">
                      {mapping.requester.email}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-gray-900">
                      {mapping.admin.name}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-gray-600">
                      {mapping.admin.email}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-gray-600">
                      {mapping.workflow_config_name || "\u2014"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <button
                        onClick={() => handleRemove(mapping.id)}
                        className="text-sm font-medium text-red-600 hover:text-red-700"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add mapping slide panel */}
      <SlidePanel
        isOpen={isPanelOpen}
        onClose={() => setIsPanelOpen(false)}
        title="Add Mapping"
        footer={
          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={submitting || !formRequesterId || !formAdminId}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create"}
            </button>
            <button
              onClick={() => setIsPanelOpen(false)}
              className="rounded-md px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
            >
              Cancel
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Select Requester */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">
              Select Requester
            </label>
            <select
              value={formRequesterId}
              onChange={(e) => setFormRequesterId(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">Choose a requester...</option>
              {requesters.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>

          {/* Select Admin */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">
              Select Admin / Handler
            </label>
            <select
              value={formAdminId}
              onChange={(e) => setFormAdminId(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">Choose an admin...</option>
              {admins.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>

          {/* Select Workflow Config */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">
              Workflow Configuration
            </label>
            <select
              value={formConfigId}
              onChange={(e) => setFormConfigId(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">Default</option>
              {workflowConfigs.map((cfg) => (
                <option key={cfg.id} value={cfg.id}>
                  {cfg.name} {cfg.is_default ? "(Default)" : ""}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-400">
              Assign a specific workflow template config to this requester
            </p>
          </div>
        </div>
      </SlidePanel>
    </div>
  );
}
