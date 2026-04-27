import { useCallback, useEffect, useRef, useState } from "react";
import { Settings, LayoutGrid, List, Check, Save, Loader2, Pencil, Plus } from "lucide-react";
import { workflowService } from "../services/workflowService";
import { SUCCESS_MESSAGES } from "../utils/constants";
import type { WorkflowConfig as WfConfig, FlowagentTemplate, BlueprintTaskConfig } from "../types/workflow";
import { userService } from "../services/userService";
import type { User } from "../types/user";
import { usePageTitle } from "../hooks/usePageTitle";
import { SlidePanel } from "../components/common/SlidePanel";

type ViewMode = "kanban" | "table";

// Dynamic category color palette (cycles for arbitrary categories)
const CATEGORY_PALETTE = [
  { bg: "bg-blue-50", border: "border-blue-200", headerBg: "bg-blue-600" },
  { bg: "bg-emerald-50", border: "border-emerald-200", headerBg: "bg-emerald-600" },
  { bg: "bg-purple-50", border: "border-purple-200", headerBg: "bg-purple-600" },
  { bg: "bg-amber-50", border: "border-amber-200", headerBg: "bg-amber-600" },
  { bg: "bg-rose-50", border: "border-rose-200", headerBg: "bg-rose-600" },
  { bg: "bg-cyan-50", border: "border-cyan-200", headerBg: "bg-cyan-600" },
  { bg: "bg-orange-50", border: "border-orange-200", headerBg: "bg-orange-600" },
  { bg: "bg-indigo-50", border: "border-indigo-200", headerBg: "bg-indigo-600" },
];

// ---------------------------------------------------------------------------
// Create / Edit slide-over panel
// ---------------------------------------------------------------------------
function ConfigSlidePanel({
  mode,
  templates,
  initialName,
  initialBlueprintId,
  saving,
  onSave,
  onClose,
}: {
  mode: "create" | "edit" | null;
  templates: FlowagentTemplate[];
  initialName: string;
  initialBlueprintId: number | null;
  saving: boolean;
  onSave: (name: string, blueprintId: number) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [blueprintId, setBlueprintId] = useState<number | null>(initialBlueprintId);

  // Reset form when mode/initial values change
  useEffect(() => {
    setName(initialName);
    setBlueprintId(initialBlueprintId);
  }, [mode, initialName, initialBlueprintId]);

  const canSave = name.trim() && blueprintId;

  return (
    <SlidePanel
      isOpen={!!mode}
      onClose={onClose}
      title={mode === "create" ? "Create New Workflow" : "Edit Workflow"}
      width="sm"
      footer={
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={() => canSave && onSave(name.trim(), blueprintId!)}
            disabled={!canSave || saving}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {mode === "create" ? "Create" : "Save"}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Workflow Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            placeholder="Enter workflow name"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">FlowAgent Blueprint</label>
          <select
            value={blueprintId ?? ""}
            onChange={(e) => setBlueprintId(e.target.value ? Number(e.target.value) : null)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          >
            <option value="">Select a blueprint</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>{t.workflow_name}</option>
            ))}
          </select>
          {mode === "edit" && blueprintId !== initialBlueprintId && blueprintId && (
            <p className="mt-1 text-[10px] text-amber-600">
              Changing the blueprint will reset all owner/duration assignments.
            </p>
          )}
        </div>
      </div>
    </SlidePanel>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export function WorkflowConfig() {
  usePageTitle("Workflow Config");
  const [configs, setConfigs] = useState<WfConfig[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedConfigId, setSelectedConfigId] = useState<number | undefined>();
  const [viewMode, setViewMode] = useState<ViewMode>("kanban");
  const [templates, setTemplates] = useState<FlowagentTemplate[]>([]);
  const [blueprintTaskConfigs, setBlueprintTaskConfigs] = useState<BlueprintTaskConfig[]>([]);
  const [savingBlueprint, setSavingBlueprint] = useState(false);
  const [loadingBlueprint, setLoadingBlueprint] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  // Popup state
  const [popupMode, setPopupMode] = useState<"create" | "edit" | null>(null);
  const [popupSaving, setPopupSaving] = useState(false);

  const selectedConfig = configs.find((c) => c.id === selectedConfigId);

  const fetchConfigs = useCallback(async () => {
    try {
      const data = await workflowService.getWorkflowConfigs();
      setConfigs(data);
      setSelectedConfigId((prev) => {
        if (!prev && data.length > 0) {
          const defaultCfg = data.find((c) => c.is_default) || data[0];
          return defaultCfg.id;
        }
        return prev;
      });
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTemplates = useCallback(async () => {
    try {
      const data = await workflowService.getFlowagentTemplates();
      setTemplates(data);
    } catch {
      // silently fail
    }
  }, []);

  const templatesRef = useRef<FlowagentTemplate[]>([]);
  templatesRef.current = templates;

  // Load blueprint task configs for the selected config
  const loadBlueprintConfig = useCallback(async (configId: number, blueprintId: number | null) => {
    if (!blueprintId) {
      setBlueprintTaskConfigs([]);
      return;
    }
    setLoadingBlueprint(true);
    try {
      const saved = await workflowService.getBlueprintTaskConfig(configId);
      // Find the template to merge defaults (for display only — no insertion)
      const template = templatesRef.current.find((t) => t.id === blueprintId);
      if (!template) {
        setBlueprintTaskConfigs(saved);
        return;
      }
      // Merge: for each template task, use saved config if exists, otherwise defaults
      const merged: BlueprintTaskConfig[] = [];
      for (const cat of template.categories) {
        for (const task of cat.tasks) {
          const existing = saved.find((s) => s.fa_task_id === task.task_id);
          if (existing) {
            merged.push(existing);
          } else {
            merged.push({
              fa_task_id: task.task_id,
              fa_category_id: cat.category_id,
              task_name: task.task_name,
              category_name: cat.category_name,
              owner_id: null,
              owner_name: null,
              duration_days: 2,
              is_active: task.is_active,
            });
          }
        }
      }
      setBlueprintTaskConfigs(merged);
    } catch {
      // silently fail
    } finally {
      setLoadingBlueprint(false);
    }
  }, []);

  useEffect(() => {
    fetchConfigs();
    fetchTemplates();
    userService.list().then(setUsers).catch(() => {});
  }, []);

  // Auto-dismiss success message after 3 seconds
  useEffect(() => {
    if (!successMsg) return;
    const timer = setTimeout(() => setSuccessMsg(""), 3000);
    return () => clearTimeout(timer);
  }, [successMsg]);

  // Auto-load tasks when config changes
  useEffect(() => {
    if (selectedConfigId && selectedConfig?.flowagent_blueprint_id) {
      loadBlueprintConfig(selectedConfigId, selectedConfig.flowagent_blueprint_id);
    } else {
      setBlueprintTaskConfigs([]);
    }
  }, [selectedConfigId, selectedConfig?.flowagent_blueprint_id, loadBlueprintConfig]);

  // --- Popup handlers ---

  const handlePopupSave = async (name: string, blueprintId: number) => {
    setPopupSaving(true);
    try {
      if (popupMode === "create") {
        // Single atomic create: config + FA task configs
        const result = await workflowService.createConfigWithBlueprint({
          name,
          flowagent_blueprint_id: blueprintId,
        });
        await fetchConfigs();
        setSelectedConfigId(result.config.id);
        setBlueprintTaskConfigs(result.tasks);
        setSuccessMsg("Workflow created successfully");
      } else if (popupMode === "edit" && selectedConfigId) {
        // Update name and/or blueprint
        await workflowService.updateWorkflowConfig(selectedConfigId, {
          name,
          flowagent_blueprint_id: blueprintId,
        });
        await fetchConfigs();
        // If blueprint changed, reload tasks (backend re-created them)
        await loadBlueprintConfig(selectedConfigId, blueprintId);
        setSuccessMsg(SUCCESS_MESSAGES.CONFIG_RENAMED);
      }
      setPopupMode(null);
    } catch (err) {
      console.error("Popup save failed:", err);
      setSuccessMsg(""); // clear any stale success
      alert(popupMode === "create" ? "Failed to create workflow. Please try again." : "Failed to update workflow. Please try again.");
    } finally {
      setPopupSaving(false);
    }
  };

  // --- Task editing handlers ---

  const handleBlueprintTaskChange = (index: number, field: keyof BlueprintTaskConfig, value: unknown) => {
    setBlueprintTaskConfigs((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleSaveBlueprint = async () => {
    if (!selectedConfigId || !selectedConfig?.flowagent_blueprint_id) return;
    setSavingBlueprint(true);
    try {
      const tasks = blueprintTaskConfigs.map(({ id: _id, owner_name: _on, ...rest }) => rest);
      const saved = await workflowService.saveBlueprintTaskConfig(selectedConfigId, {
        blueprint_id: selectedConfig.flowagent_blueprint_id,
        tasks,
      });
      setBlueprintTaskConfigs(saved);
      setSuccessMsg(SUCCESS_MESSAGES.BLUEPRINT_CONFIG_SAVED);
    } catch (err) {
      console.error("Save blueprint config failed:", err);
    } finally {
      setSavingBlueprint(false);
    }
  };

  // Group tasks by category for kanban
  const tasksByCategory = new Map<string, { tasks: BlueprintTaskConfig[]; indices: number[] }>();
  blueprintTaskConfigs.forEach((task, idx) => {
    const entry = tasksByCategory.get(task.category_name) || { tasks: [], indices: [] };
    entry.tasks.push(task);
    entry.indices.push(idx);
    tasksByCategory.set(task.category_name, entry);
  });
  const categoryNames = Array.from(tasksByCategory.keys());

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-blue-600" />
          <h1 className="text-lg font-bold text-gray-900">Workflow Configuration</h1>
          {successMsg && (
            <span className="flex items-center gap-1 text-xs text-green-600 animate-pulse">
              <Check className="h-3 w-3" /> {successMsg}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {/* Config selector */}
          <select
            value={selectedConfigId || ""}
            onChange={(e) => setSelectedConfigId(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-xs text-gray-900 focus:border-blue-500 focus:outline-none"
          >
            {configs.map((cfg) => (
              <option key={cfg.id} value={cfg.id}>
                {cfg.name} {cfg.is_default ? "(Default)" : ""} — {cfg.step_count} steps
              </option>
            ))}
          </select>
          {/* Edit button */}
          <button
            onClick={() => setPopupMode("edit")}
            disabled={!selectedConfigId}
            className="rounded p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-50"
            title="Edit workflow name & blueprint"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {/* New workflow button */}
          <button
            onClick={() => setPopupMode("create")}
            className="rounded p-1 text-gray-400 hover:text-green-600 hover:bg-green-50"
            title="Create new workflow"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          {/* View toggle */}
          <div className="flex rounded-lg border border-gray-300 overflow-hidden">
            <button
              onClick={() => setViewMode("kanban")}
              className={`px-1.5 py-1 ${viewMode === "kanban" ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`px-1.5 py-1 ${viewMode === "table" ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading || loadingBlueprint ? (
        <div className="p-8 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading...
        </div>
      ) : !selectedConfig?.flowagent_blueprint_id ? (
        <div className="p-8 text-center text-sm text-gray-500">
          No blueprint assigned. Click the edit icon to assign a FlowAgent blueprint to this workflow.
        </div>
      ) : blueprintTaskConfigs.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500">No tasks found for this blueprint.</div>
      ) : viewMode === "kanban" ? (
        /* Kanban View — FlowAgent tasks grouped by category */
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-x-auto">
            <div className="flex gap-3 h-full pb-2" style={{ minWidth: categoryNames.length * 280 }}>
              {categoryNames.map((catName, catIdx) => {
                const { tasks, indices } = tasksByCategory.get(catName)!;
                const colors = CATEGORY_PALETTE[catIdx % CATEGORY_PALETTE.length];

                return (
                  <div
                    key={catName}
                    className={`flex flex-col rounded-lg border ${colors.border} ${colors.bg} w-[270px] flex-shrink-0`}
                  >
                    {/* Column header */}
                    <div className={`${colors.headerBg} rounded-t-lg px-3 py-2`}>
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-white truncate">{catName}</h3>
                        <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {tasks.length}
                        </span>
                      </div>
                    </div>

                    {/* Cards */}
                    <div className="flex-1 overflow-y-auto p-2 space-y-2">
                      {tasks.map((task, localIdx) => {
                        const globalIdx = indices[localIdx];
                        return (
                          <div
                            key={task.fa_task_id}
                            className="rounded-md bg-white border border-gray-200 p-2.5 space-y-2"
                          >
                            <p className="text-xs font-medium text-gray-800 line-clamp-2">FA-{task.fa_task_id} | {task.task_name}</p>
                            {/* Owner dropdown */}
                            <select
                              value={task.owner_id ?? ""}
                              onChange={(e) =>
                                handleBlueprintTaskChange(globalIdx, "owner_id", e.target.value ? Number(e.target.value) : null)
                              }
                              className="w-full rounded border border-gray-200 px-2 py-1 text-xs text-gray-700 focus:border-blue-400 focus:outline-none bg-gray-50"
                            >
                              <option value="">Unassigned</option>
                              {users.map((u) => (
                                <option key={u.id} value={u.id}>{u.name}</option>
                              ))}
                            </select>
                            {/* Duration + Active row */}
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={0}
                                value={task.duration_days}
                                onChange={(e) =>
                                  handleBlueprintTaskChange(globalIdx, "duration_days", parseInt(e.target.value) || 0)
                                }
                                className="w-16 rounded border border-gray-200 px-2 py-1 text-xs text-gray-700 focus:border-blue-400 focus:outline-none bg-gray-50"
                              />
                              <span className="text-[10px] text-gray-400">days</span>
                              <label className="ml-auto flex items-center gap-1 text-[10px] text-gray-500">
                                <input
                                  type="checkbox"
                                  checked={task.is_active}
                                  onChange={(e) =>
                                    handleBlueprintTaskChange(globalIdx, "is_active", e.target.checked)
                                  }
                                  className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                Active
                              </label>
                            </div>
                            {/* Depends on dropdown */}
                            <select
                              value={task.dependent_fa_task_ids?.[0] ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                handleBlueprintTaskChange(
                                  globalIdx,
                                  "dependent_fa_task_ids",
                                  val ? [Number(val)] : null
                                );
                              }}
                              className="w-full rounded border border-gray-200 px-2 py-1 text-xs text-gray-700 focus:border-blue-400 focus:outline-none bg-gray-50"
                            >
                              <option value="">Depends on: None</option>
                              {blueprintTaskConfigs
                                .filter((t) => t.fa_task_id !== task.fa_task_id)
                                .map((t) => (
                                  <option key={t.fa_task_id} value={t.fa_task_id}>
                                    FA-{t.fa_task_id} | {t.task_name}
                                  </option>
                                ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Save button */}
          <div className="flex justify-end px-4 py-3 border-t border-gray-200 flex-shrink-0">
            <button
              onClick={handleSaveBlueprint}
              disabled={savingBlueprint}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {savingBlueprint ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {savingBlueprint ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      ) : (
        /* Table View */
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="rounded-lg bg-white shadow-sm border border-gray-200 flex-1 flex flex-col min-h-0">
            <div className="overflow-auto flex-1">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-gray-50 z-10">
                  <tr className="border-b border-gray-200">
                    <th className="px-3 py-2.5 font-medium text-gray-500">Category</th>
                    <th className="px-3 py-2.5 font-medium text-gray-500">Task Name</th>
                    <th className="px-3 py-2.5 font-medium text-gray-500">Owner</th>
                    <th className="px-3 py-2.5 font-medium text-gray-500 w-24">Duration (Days)</th>
                    <th className="px-3 py-2.5 font-medium text-gray-500 w-16">Active</th>
                    <th className="px-3 py-2.5 font-medium text-gray-500">Depends On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {blueprintTaskConfigs.map((task, idx) => (
                    <tr key={task.fa_task_id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-3 py-2.5 text-gray-700">{task.category_name}</td>
                      <td className="px-3 py-2.5 text-gray-900">FA-{task.fa_task_id} | {task.task_name}</td>
                      <td className="px-3 py-2.5">
                        <select
                          value={task.owner_id ?? ""}
                          onChange={(e) =>
                            handleBlueprintTaskChange(idx, "owner_id", e.target.value ? Number(e.target.value) : null)
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-sm focus:border-blue-400 focus:outline-none"
                        >
                          <option value="">Unassigned</option>
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min={0}
                          value={task.duration_days}
                          onChange={(e) =>
                            handleBlueprintTaskChange(idx, "duration_days", parseInt(e.target.value) || 0)
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 text-sm focus:border-blue-400 focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={task.is_active}
                          onChange={(e) =>
                            handleBlueprintTaskChange(idx, "is_active", e.target.checked)
                          }
                          className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={task.dependent_fa_task_ids?.[0] ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            handleBlueprintTaskChange(
                              idx,
                              "dependent_fa_task_ids",
                              val ? [Number(val)] : null
                            );
                          }}
                          className="w-full rounded border border-gray-300 px-2 py-1 text-sm focus:border-blue-400 focus:outline-none"
                        >
                          <option value="">None</option>
                          {blueprintTaskConfigs
                            .filter((t) => t.fa_task_id !== task.fa_task_id)
                            .map((t) => (
                              <option key={t.fa_task_id} value={t.fa_task_id}>
                                FA-{t.fa_task_id} | {t.task_name}
                              </option>
                            ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Save button */}
            <div className="flex justify-end px-4 py-3 border-t border-gray-200 flex-shrink-0">
              <button
                onClick={handleSaveBlueprint}
                disabled={savingBlueprint}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {savingBlueprint ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {savingBlueprint ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Slide Panel */}
      <ConfigSlidePanel
        mode={popupMode}
        templates={templates}
        initialName={popupMode === "edit" && selectedConfig ? selectedConfig.name : ""}
        initialBlueprintId={popupMode === "edit" && selectedConfig ? (selectedConfig.flowagent_blueprint_id ?? null) : null}
        saving={popupSaving}
        onSave={handlePopupSave}
        onClose={() => setPopupMode(null)}
      />
    </div>
  );
}
