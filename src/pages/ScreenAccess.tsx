import { useCallback, useEffect, useState } from "react";
import { Shield, Save, Check } from "lucide-react";
import api from "../services/api";
import { SUCCESS_MESSAGES } from "../utils/constants";
import { usePageTitle } from "../hooks/usePageTitle";

interface RoleInfo {
  key: string;
  label: string;
}

interface ScreenInfo {
  key: string;
  label: string;
}

export function ScreenAccess() {
  usePageTitle("Screen Access");
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [matrix, setMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const [screens, setScreens] = useState<ScreenInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!successMsg) return;
    const timer = setTimeout(() => setSuccessMsg(""), 3000);
    return () => clearTimeout(timer);
  }, [successMsg]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, matrixRes, screensRes] = await Promise.all([
        api.get<RoleInfo[]>("/roles"),
        api.get<{ matrix: Record<string, Record<string, boolean>> }>("/screen-access"),
        api.get<ScreenInfo[]>("/screen-access/screens"),
      ]);
      setRoles(rolesRes.data);
      setMatrix(matrixRes.data.matrix);
      setScreens(screensRes.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleAccess = (roleKey: string, screenKey: string) => {
    // Don't allow toggling ADMIN
    if (roleKey === "ADMIN") return;

    setMatrix((prev) => ({
      ...prev,
      [roleKey]: {
        ...prev[roleKey],
        [screenKey]: !prev[roleKey]?.[screenKey],
      },
    }));
    setSuccessMsg("");
  };

  const handleSave = async () => {
    setSaving(true);
    setSuccessMsg("");
    try {
      const res = await api.put<{ matrix: Record<string, Record<string, boolean>> }>("/screen-access", { matrix });
      setMatrix(res.data.matrix);
      setSuccessMsg(SUCCESS_MESSAGES.SCREEN_ACCESS_SAVED);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900">Screen Access</h1>
          {successMsg && (
            <span className="flex items-center gap-1 text-xs text-green-600 animate-pulse">
              <Check className="h-3 w-3" /> {successMsg}
            </span>
          )}
        </div>
        <button
          onClick={handleSave}
          disabled={saving || loading}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      <p className="text-sm text-gray-500">
        Configure which screens each role can access. Admin always has full access.
      </p>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <div className="rounded-lg bg-white shadow-sm border border-gray-200">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="whitespace-nowrap px-6 py-3 font-medium text-gray-500 sticky left-0 bg-white">
                    Role
                  </th>
                  {screens.map((screen) => (
                    <th
                      key={screen.key}
                      className="whitespace-nowrap px-4 py-3 font-medium text-gray-500 text-center"
                    >
                      {screen.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {roles.map((role) => (
                  <tr key={role.key} className="hover:bg-gray-50 transition-colors">
                    <td className="whitespace-nowrap px-6 py-3 font-medium text-gray-900 sticky left-0 bg-white">
                      {role.label}
                      {role.key === "ADMIN" && (
                        <span className="ml-2 text-xs text-gray-400">(full access)</span>
                      )}
                    </td>
                    {screens.map((screen) => {
                      const isAdmin = role.key === "ADMIN";
                      const isEnabled = isAdmin ? true : matrix[role.key]?.[screen.key] ?? false;
                      return (
                        <td key={screen.key} className="px-4 py-3 text-center">
                          <label className="inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isEnabled}
                              onChange={() => toggleAccess(role.key, screen.key)}
                              disabled={isAdmin}
                              className="h-4 w-4 rounded border-gray-300 text-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                          </label>
                        </td>
                      );
                    })}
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
