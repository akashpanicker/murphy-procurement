import { useCallback, useEffect, useRef, useState } from "react";
import { Users, Plus, Search, Pencil, RefreshCw } from "lucide-react";
import { SlidePanel } from "../components/common/SlidePanel";
import { userService } from "../services/userService";
import { type User } from "../types/user";
import { useAuth } from "../hooks/useAuth";
import { usePageTitle } from "../hooks/usePageTitle";

interface AzureADResult {
  id: string;
  displayName: string;
  mail: string;
}

export function UserManagement() {
  const { availableRoles, getRoleLabel } = useAuth();
  usePageTitle("User Management");
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync state
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const syncResultTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Panel state
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Form state
  const [azureSearch, setAzureSearch] = useState("");
  const [azureResults, setAzureResults] = useState<AzureADResult[]>([]);
  const [selectedAzureUser, setSelectedAzureUser] = useState<AzureADResult | null>(null);
  const [formRoles, setFormRoles] = useState<string[]>(["REQUESTER"]);
  const [formManagerId, setFormManagerId] = useState<string>("");
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await userService.list();
      setUsers(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSyncFlowAgentIds = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncResult(null);
    if (syncResultTimer.current) clearTimeout(syncResultTimer.current);
    try {
      const result = await userService.syncFlowAgentIds();
      setSyncResult(`Synced: ${result.updated} updated of ${result.total_fa_users} FlowAgent users`);
      await fetchUsers();
    } catch (err) {
      setSyncResult(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
      syncResultTimer.current = setTimeout(() => setSyncResult(null), 4000);
    }
  };

  const handleSearchAzureAD = async () => {
    if (!azureSearch.trim()) return;
    setSearching(true);
    try {
      const results = await userService.searchAzureAD(azureSearch);
      setAzureResults(results);
      if (results.length === 1) {
        setSelectedAzureUser(results[0]);
      }
    } catch {
      setAzureResults([]);
    } finally {
      setSearching(false);
    }
  };

  const openAddPanel = () => {
    setEditingUser(null);
    setAzureSearch("");
    setAzureResults([]);
    setSelectedAzureUser(null);
    setFormRoles(["REQUESTER"]);
    setFormManagerId("");
    setIsPanelOpen(true);
  };

  const openEditPanel = (user: User) => {
    setEditingUser(user);
    setAzureSearch("");
    setAzureResults([]);
    setSelectedAzureUser(null);
    setFormRoles(user.roles?.length ? [...user.roles] : [user.role]);
    setFormManagerId(user.manager_id ? String(user.manager_id) : "");
    setIsPanelOpen(true);
  };

  const toggleRole = (role: string) => {
    setFormRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      if (editingUser) {
        await userService.update(editingUser.id, {
          roles: formRoles,
          role: formRoles[0] || "REQUESTER",
          manager_id: formManagerId ? Number(formManagerId) : undefined,
        });
      } else if (selectedAzureUser) {
        await userService.create({
          email: selectedAzureUser.mail,
          name: selectedAzureUser.displayName,
          role: formRoles[0] || "REQUESTER",
          roles: formRoles,
          manager_id: formManagerId ? Number(formManagerId) : undefined,
          azure_ad_id: selectedAzureUser.id,
        });
      }
      setIsPanelOpen(false);
      fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed");
    } finally {
      setSubmitting(false);
    }
  };

  const managers = users.filter(
    (u) => {
      const roles = u.roles?.length ? u.roles : [u.role];
      return roles.includes("ADMIN");
    },
  );

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
        </div>
        <div className="flex items-center gap-2">
          {syncResult && (
            <span className="text-xs text-gray-600 bg-gray-100 rounded px-2 py-1">{syncResult}</span>
          )}
          <button
            onClick={handleSyncFlowAgentIds}
            disabled={syncing}
            className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            title="Sync FlowAgent User IDs"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync FA IDs"}
          </button>
          <button
            onClick={openAddPanel}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add User
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Users table */}
      <div className="rounded-lg bg-white shadow-sm border border-gray-200">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">No users found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">Name</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">Email</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">Roles</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">Status</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">FlowAgent ID</th>
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {users.map((u) => {
                  const displayRoles = u.roles?.length ? u.roles : [u.role];
                  return (
                    <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                      <td className="whitespace-nowrap px-6 py-4 text-gray-900">{u.name}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-gray-600">{u.email}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {displayRoles.map((r) => (
                            <span
                              key={r}
                              className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700"
                            >
                              {getRoleLabel(r)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            u.is_active
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-gray-600">
                        {u.flowagent_user_id ?? "\u2014"}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <button
                          onClick={() => openEditPanel(u)}
                          className="rounded p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50"
                          title="Edit user"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit slide panel */}
      <SlidePanel
        isOpen={isPanelOpen}
        onClose={() => setIsPanelOpen(false)}
        title={editingUser ? "Edit User" : "Add User"}
        footer={
          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={submitting || (!editingUser && !selectedAzureUser) || formRoles.length === 0}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Saving..." : editingUser ? "Update" : "Create"}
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
          {/* Azure AD search (only for new users) */}
          {!editingUser && (
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Search Azure AD by Email
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={azureSearch}
                    onChange={(e) => setAzureSearch(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSearchAzureAD()}
                    placeholder="user@company.com"
                    className="w-full rounded-md border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <button
                  onClick={handleSearchAzureAD}
                  disabled={searching}
                  className="rounded-md bg-gray-100 px-3 py-2 text-sm text-gray-700 hover:bg-gray-200 disabled:opacity-50"
                >
                  {searching ? "..." : "Search"}
                </button>
              </div>

              {azureResults.length > 0 && (
                <ul className="mt-2 max-h-40 overflow-y-auto rounded-md border border-gray-200 bg-white">
                  {azureResults.map((r) => (
                    <li
                      key={r.id}
                      onClick={() => setSelectedAzureUser(r)}
                      className={`cursor-pointer px-3 py-2 text-sm hover:bg-gray-50 ${
                        selectedAzureUser?.id === r.id
                          ? "bg-blue-50 text-blue-700"
                          : "text-gray-900"
                      }`}
                    >
                      <p className="font-medium">{r.displayName}</p>
                      <p className="text-xs text-gray-500">{r.mail}</p>
                    </li>
                  ))}
                </ul>
              )}

              {selectedAzureUser && (
                <p className="mt-2 text-xs text-green-600">
                  Selected: {selectedAzureUser.displayName} ({selectedAzureUser.mail})
                </p>
              )}
            </div>
          )}

          {/* Editing: show current user info */}
          {editingUser && (
            <div className="rounded-md bg-gray-50 px-3 py-2">
              <p className="text-sm font-medium text-gray-900">{editingUser.name}</p>
              <p className="text-xs text-gray-500">{editingUser.email}</p>
            </div>
          )}

          {/* Roles (multi-select checkboxes) */}
          <div>
            <label className="mb-2 block text-xs font-medium text-gray-500">Roles</label>
            <div className="grid grid-cols-2 gap-2">
              {availableRoles.map((r) => (
                <label
                  key={r.key}
                  className="flex items-center gap-2 rounded-md border border-gray-200 px-3 py-2 cursor-pointer hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={formRoles.includes(r.key)}
                    onChange={() => toggleRole(r.key)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600"
                  />
                  <span className="text-sm text-gray-700">{r.label}</span>
                </label>
              ))}
            </div>
            {formRoles.length === 0 && (
              <p className="mt-1 text-xs text-red-500">Select at least one role</p>
            )}
          </div>

          {/* Manager */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-500">Manager</label>
            <select
              value={formManagerId}
              onChange={(e) => setFormManagerId(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">None</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </SlidePanel>
    </div>
  );
}
