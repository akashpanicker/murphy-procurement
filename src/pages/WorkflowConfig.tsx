import { useCallback, useEffect, useState } from "react";
import { Settings, Plus, Pencil, Trash2, Copy, LayoutGrid, List, Check, X } from "lucide-react";
import { workflowService } from "../services/workflowService";
import type { WorkflowTemplateStep, WorkflowConfig as WfConfig } from "../types/workflow";
import { userService } from "../services/userService";
import type { User } from "../types/user";
import { SlidePanel } from "../components/common/SlidePanel";
import { CATEGORY_COLORS, ROLES } from "../utils/constants";

interface EditForm {
  template_name: string;
  category_name: string;
  category_sort_order: number;
  task_code: string;
  task_sort_order: number;
  task_name: string;
  task_type: string;
  assignee_role: string;
  approver_role: string;
  owner_id: number | null;
  depends_on_category_order: number | null;
  depends_on_task_codes: string;
  duration_days: number;
  is_active: boolean;
  config_id: number | null;
}

const EMPTY_FORM: EditForm = {
  template_name: "Procurement",
  category_name: "",
  category_sort_order: 0,
  task_code: "",
  task_sort_order: 0,
  task_name: "",
  task_type: "Autonomous",
  assignee_role: "ADMIN",
  approver_role: "",
  owner_id: null,
  depends_on_category_order: null,
  depends_on_task_codes: "",
  duration_days: 3,
  is_active: true,
  config_id: null,
};

const FIXED_CATEGORIES = ["Contracts", "Buyer", "Requester/Approver", "Vendor", "Cost Controller", "Governance"];

type ViewMode = "kanban" | "table";

export function WorkflowConfig() {
  const [steps, setSteps] = useState<WorkflowTemplateStep[]>([]);
  const [configs, setConfigs] = useState<WfConfig[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState<EditForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [selectedConfigId, setSelectedConfigId] = useState<number | undefined>();
  const [viewMode, setViewMode] = useState<ViewMode>("kanban");
  const [editingConfigName, setEditingConfigName] = useState(false);
  const [configNameValue, setConfigNameValue] = useState("");

  const fetchConfigs = useCallback(async () => {
    try {
      const data = await workflowService.getWorkflowConfigs();
      setConfigs(data);
      if (!selectedConfigId && data.length > 0) {
        const defaultCfg = data.find((c) => c.is_default) || data[0];
        setSelectedConfigId(defaultCfg.id);
      }
    } catch {
      // silently fail
    }
  }, [selectedConfigId]);

  const fetchSteps = useCallback(async () => {
    setLoading(true);
    try {
      const data = await workflowService.getTemplateSteps(selectedConfigId);
      setSteps(data);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [selectedConfigId]);

  useEffect(() => {
    fetchConfigs();
    userService.list().then(setUsers).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedConfigId) fetchSteps();
  }, [selectedConfigId, fetchSteps]);

  const startEdit = (step: WorkflowTemplateStep) => {
    setEditingId(step.id);
    setIsAdding(false);
    setForm({
      template_name: step.template_name,
      category_name: step.category_name,
      category_sort_order: step.category_sort_order,
      task_code: step.task_code || "",
      task_sort_order: step.task_sort_order || 0,
      task_name: step.task_name,
      task_type: step.task_type,
      assignee_role: step.assignee_role || "",
      approver_role: step.approver_role || "",
      owner_id: step.owner_id,
      depends_on_category_order: step.depends_on_category_order,
      depends_on_task_codes: step.depends_on_task_codes || "",
      duration_days: step.duration_days,
      is_active: step.is_active,
      config_id: step.config_id ?? selectedConfigId ?? null,
    });
    setShowPanel(true);
  };

  const startAdd = (categoryName?: string) => {
    const catIndex = categoryName ? FIXED_CATEGORIES.indexOf(categoryName) + 1 : (steps.length > 0 ? Math.max(...steps.map((s) => s.category_sort_order)) + 1 : 1);
    const catSteps = categoryName ? steps.filter((s) => s.category_name === categoryName) : [];
    const nextTaskOrder = catSteps.length > 0 ? Math.max(...catSteps.map((s) => s.task_sort_order || 0)) + 1 : 1;

    setIsAdding(true);
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category_name: categoryName || "",
      category_sort_order: catIndex,
      task_sort_order: nextTaskOrder,
      config_id: selectedConfigId ?? null,
    });
    setShowPanel(true);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setIsAdding(false);
    setForm(EMPTY_FORM);
    setShowPanel(false);
  };

  const handleSave = async () => {
    if (!form.category_name.trim() || !form.task_name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        task_code: form.task_code || null,
        depends_on_task_codes: form.depends_on_task_codes || null,
        config_id: form.config_id,
      };
      if (isAdding) {
        await workflowService.createTemplateStep(payload as Partial<WorkflowTemplateStep>);
      } else if (editingId) {
        await workflowService.updateTemplateStep(editingId, payload as Partial<WorkflowTemplateStep>);
      }
      cancelEdit();
      fetchSteps();
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this workflow step?")) return;
    try {
      await workflowService.deleteTemplateStep(id);
      fetchSteps();
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const handleCloneConfig = async () => {
    if (!selectedConfigId) return;
    try {
      const newConfig = await workflowService.cloneWorkflowConfig(selectedConfigId);
      await fetchConfigs();
      setSelectedConfigId(newConfig.id);
    } catch (err) {
      console.error("Clone failed:", err);
    }
  };

  const handleRenameConfig = async () => {
    if (!selectedConfigId || !configNameValue.trim()) return;
    try {
      await workflowService.updateWorkflowConfig(selectedConfigId, { name: configNameValue.trim() });
      setEditingConfigName(false);
      fetchConfigs();
    } catch (err) {
      console.error("Rename failed:", err);
    }
  };

  const startRenameConfig = () => {
    const cfg = configs.find((c) => c.id === selectedConfigId);
    if (cfg) {
      setConfigNameValue(cfg.name);
      setEditingConfigName(true);
    }
  };

  const sortedSteps = [...steps].sort(
    (a, b) => a.category_sort_order - b.category_sort_order || (a.task_sort_order || 0) - (b.task_sort_order || 0)
  );

  // Group steps by category for kanban
  const stepsByCategory = new Map<string, WorkflowTemplateStep[]>();
  for (const cat of FIXED_CATEGORIES) {
    stepsByCategory.set(cat, []);
  }
  for (const step of sortedSteps) {
    const list = stepsByCategory.get(step.category_name) || [];
    list.push(step);
    stepsByCategory.set(step.category_name, list);
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-blue-600" />
          <h1 className="text-lg font-bold text-gray-900">Workflow Configuration</h1>
        </div>
        <div className="flex items-center gap-2">
          {/* Config selector */}
          <select
            value={selectedConfigId || ""}
            onChange={(e) => {
              setSelectedConfigId(Number(e.target.value));
              setEditingConfigName(false);
            }}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          >
            {configs.map((cfg) => (
              <option key={cfg.id} value={cfg.id}>
                {cfg.name} {cfg.is_default ? "(Default)" : ""} — {cfg.step_count} steps
              </option>
            ))}
          </select>
          {/* Editable config name */}
          {editingConfigName ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={configNameValue}
                onChange={(e) => setConfigNameValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleRenameConfig();
                  if (e.key === "Escape") setEditingConfigName(false);
                }}
                autoFocus
                className="rounded-lg border border-blue-400 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none w-48"
              />
              <button
                onClick={handleRenameConfig}
                disabled={!configNameValue.trim()}
                className="rounded p-1.5 text-green-600 hover:bg-green-50 disabled:opacity-50"
                title="Save name"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                onClick={() => setEditingConfigName(false)}
                className="rounded p-1.5 text-gray-400 hover:bg-gray-100"
                title="Cancel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={startRenameConfig}
              className="rounded p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50"
              title="Rename config"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={handleCloneConfig}
            className="flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            title="Clone this config"
          >
            <Copy className="h-4 w-4" />
          </button>
          {/* View toggle */}
          <div className="flex rounded-lg border border-gray-300 overflow-hidden">
            <button
              onClick={() => setViewMode("kanban")}
              className={`px-2 py-2 ${viewMode === "kanban" ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`px-2 py-2 ${viewMode === "table" ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="p-8 text-center text-sm text-gray-500">Loading...</div>
      ) : viewMode === "kanban" ? (
        /* Kanban View */
        <div className="flex-1 min-h-0 overflow-x-auto">
          <div className="flex gap-3 h-full pb-2" style={{ minWidth: FIXED_CATEGORIES.length * 260 }}>
            {FIXED_CATEGORIES.map((cat) => {
              const catSteps = stepsByCategory.get(cat) || [];
              const colors = CATEGORY_COLORS[cat] || { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-200", headerBg: "bg-gray-600" };

              return (
                <div
                  key={cat}
                  className={`flex flex-col rounded-lg border ${colors.border} ${colors.bg} w-[250px] flex-shrink-0`}
                >
                  {/* Column header */}
                  <div className={`${colors.headerBg} rounded-t-lg px-3 py-2`}>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-white">{cat}</h3>
                      <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {catSteps.length}
                      </span>
                    </div>
                  </div>

                  {/* Cards */}
                  <div className="flex-1 overflow-y-auto p-2 space-y-2">
                    {catSteps.map((step) => (
                      <div
                        key={step.id}
                        onClick={() => startEdit(step)}
                        className="rounded-md bg-white border border-gray-200 p-2.5 cursor-pointer hover:shadow-sm transition-shadow"
                      >
                        <div className="flex items-start justify-between gap-1">
                          {step.task_code && (
                            <span className="inline-flex rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold text-white flex-shrink-0">
                              {step.task_code}
                            </span>
                          )}
                          <span className={`inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-medium ${
                            step.task_type === "Approval"
                              ? "bg-purple-100 text-purple-700"
                              : step.task_type === "External"
                              ? "bg-teal-100 text-teal-700"
                              : "bg-gray-100 text-gray-600"
                          }`}>
                            {step.task_type}
                          </span>
                        </div>
                        <p className="text-xs text-gray-800 mt-1 line-clamp-2">{step.task_name}</p>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-[10px] text-gray-500">{step.assignee_role || "—"}</span>
                          <span className="text-[10px] text-gray-400">{step.duration_days}d</span>
                        </div>
                        {step.owner_name && (
                          <p className="text-[10px] text-gray-500 mt-0.5">{step.owner_name}</p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Add step at bottom */}
                  <button
                    onClick={() => startAdd(cat)}
                    className="flex items-center gap-1 px-3 py-2 text-xs text-gray-500 hover:text-blue-600 hover:bg-white/50 border-t border-gray-200"
                  >
                    <Plus className="h-3 w-3" />
                    Add Step
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Table View */
        <div className="rounded-lg bg-white shadow-sm border border-gray-200 flex-1 flex flex-col min-h-0">
          <div className="overflow-auto flex-1">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-gray-50 z-10">
                <tr className="border-b border-gray-200">
                  <th className="px-3 py-2.5 font-medium text-gray-500">Code</th>
                  <th className="px-3 py-2.5 font-medium text-gray-500">Order</th>
                  <th className="px-3 py-2.5 font-medium text-gray-500">Category</th>
                  <th className="px-3 py-2.5 font-medium text-gray-500">Task</th>
                  <th className="px-3 py-2.5 font-medium text-gray-500">Type</th>
                  <th className="px-3 py-2.5 font-medium text-gray-500">Role</th>
                  <th className="px-3 py-2.5 font-medium text-gray-500">Depends On</th>
                  <th className="px-3 py-2.5 font-medium text-gray-500">Days</th>
                  <th className="px-3 py-2.5 font-medium text-gray-500">Active</th>
                  <th className="px-3 py-2.5 font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sortedSteps.map((step) => (
                  <tr key={step.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-3 py-2.5">
                      {step.task_code ? (
                        <span className="inline-flex rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {step.task_code}
                        </span>
                      ) : (
                        <span className="text-gray-400">{"\u2014"}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-gray-600">
                      {step.category_sort_order}.{step.task_sort_order || 0}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-gray-900">{step.category_name}</td>
                    <td className="px-3 py-2.5 text-gray-700 max-w-[200px] truncate" title={step.task_name}>
                      {step.task_name}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        step.task_type === "Approval"
                          ? "bg-purple-100 text-purple-700"
                          : step.task_type === "External"
                          ? "bg-teal-100 text-teal-700"
                          : "bg-gray-100 text-gray-700"
                      }`}>
                        {step.task_type}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-gray-600">{step.assignee_role || "\u2014"}</td>
                    <td className="px-3 py-2.5 text-gray-600">{step.depends_on_task_codes || "\u2014"}</td>
                    <td className="px-3 py-2.5 text-gray-600">{step.duration_days}d</td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex h-2 w-2 rounded-full ${step.is_active ? "bg-green-500" : "bg-gray-300"}`} />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1">
                        <button
                          onClick={() => startEdit(step)}
                          className="rounded p-1 text-blue-600 hover:bg-blue-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(step.id)}
                          className="rounded p-1 text-red-500 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit / Add SlidePanel */}
      <SlidePanel
        isOpen={showPanel}
        onClose={cancelEdit}
        title={isAdding ? "Add Workflow Step" : "Edit Workflow Step"}
        footer={
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving || !form.category_name.trim() || !form.task_name.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              onClick={cancelEdit}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Task Code</label>
              <input
                type="text"
                value={form.task_code}
                onChange={(e) => setForm({ ...form, task_code: e.target.value })}
                placeholder="e.g. C01"
                maxLength={10}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Task Sort Order</label>
              <input
                type="number"
                value={form.task_sort_order}
                onChange={(e) => setForm({ ...form, task_sort_order: parseInt(e.target.value) || 0 })}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Category Name</label>
            <select
              value={form.category_name}
              onChange={(e) => {
                const cat = e.target.value;
                const idx = FIXED_CATEGORIES.indexOf(cat);
                setForm({ ...form, category_name: cat, category_sort_order: idx >= 0 ? idx + 1 : form.category_sort_order });
              }}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value="">Select category...</option>
              {FIXED_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Task Name</label>
            <input
              type="text"
              value={form.task_name}
              onChange={(e) => setForm({ ...form, task_name: e.target.value })}
              placeholder="Task name"
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Task Type</label>
            <select
              value={form.task_type}
              onChange={(e) => setForm({ ...form, task_type: e.target.value })}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value="Autonomous">Autonomous</option>
              <option value="Approval">Approval</option>
              <option value="External">External</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Assignee Role</label>
            <select
              value={form.assignee_role}
              onChange={(e) => setForm({ ...form, assignee_role: e.target.value })}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
              <option value="EXTERNAL">EXTERNAL</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Approver Role</label>
            <select
              value={form.approver_role}
              onChange={(e) => setForm({ ...form, approver_role: e.target.value })}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value="">None</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Owner</label>
            <select
              value={form.owner_id ?? ""}
              onChange={(e) => setForm({ ...form, owner_id: e.target.value ? Number(e.target.value) : null })}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value="">By Role</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Depends On (Task Codes)</label>
            <input
              type="text"
              value={form.depends_on_task_codes}
              onChange={(e) => setForm({ ...form, depends_on_task_codes: e.target.value })}
              placeholder="e.g. C01, C02"
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            />
            <p className="text-[10px] text-gray-400 mt-0.5">Comma-separated task codes</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Duration (Days)</label>
            <input
              type="number"
              value={form.duration_days}
              onChange={(e) => setForm({ ...form, duration_days: parseInt(e.target.value) || 3 })}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-gray-700">Active</span>
            </label>
          </div>
        </div>
      </SlidePanel>
    </div>
  );
}
