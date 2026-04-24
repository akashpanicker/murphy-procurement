import { useMemo, useState } from "react";
import {
  Plus,
  Calendar,
  User,
  Link2,
} from "lucide-react";
import { type Category, type Task, TaskStatus, TaskType } from "../../types/workflow";
import { StatusBadge } from "../common/StatusBadge";
import { formatDate } from "../../utils/helpers";
import { workflowService } from "../../services/workflowService";
import { CATEGORY_COLORS } from "../../utils/constants";

interface KanbanBoardProps {
  categories: Category[];
  tasks: Task[];
  workflowId: number;
  onRefresh?: () => void;
  onTaskClick?: (task: Task) => void;
}

interface AddTaskFormData {
  name: string;
  type: TaskType;
  owner_id: string;
  due_date: string;
  after_task_id: string;
}

const INITIAL_FORM: AddTaskFormData = {
  name: "",
  type: TaskType.AUTONOMOUS,
  owner_id: "",
  due_date: "",
  after_task_id: "",
};

const TILE_STATUS_COLORS: Record<string, { border: string; bg: string; left: string }> = {
  [TaskStatus.DEPENDENT]: { border: "border-gray-300", bg: "bg-gray-50", left: "bg-gray-400" },
  [TaskStatus.OPEN]: { border: "border-cyan-300", bg: "bg-cyan-50/40", left: "bg-cyan-500" },
  [TaskStatus.IN_PROGRESS]: { border: "border-yellow-300", bg: "bg-yellow-50/40", left: "bg-yellow-500" },
  [TaskStatus.PENDING_APPROVAL]: { border: "border-purple-300", bg: "bg-purple-50/40", left: "bg-purple-500" },
  [TaskStatus.COMPLETED]: { border: "border-green-300", bg: "bg-green-50/40", left: "bg-green-500" },
};

const STATUS_QUICK_OPTIONS: Record<string, { label: string; status: TaskStatus; color: string }[]> = {
  [TaskStatus.OPEN]: [
    { label: "Start", status: TaskStatus.IN_PROGRESS, color: "bg-blue-600 hover:bg-blue-700" },
  ],
  [TaskStatus.IN_PROGRESS]: [
    { label: "Complete", status: TaskStatus.COMPLETED, color: "bg-green-600 hover:bg-green-700" },
  ],
};

const DEFAULT_CAT_COLORS = { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-200", headerBg: "bg-gray-600" };

function KanbanTile({
  task,
  onClick,
  onStatusChange,
  allTasks,
}: {
  task: Task;
  onClick?: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => void;
  allTasks: Task[];
}) {
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== TaskStatus.COMPLETED;
  const quickActions = STATUS_QUICK_OPTIONS[task.status] || [];
  const tileColors = TILE_STATUS_COLORS[task.status] ?? TILE_STATUS_COLORS[TaskStatus.DEPENDENT];

  // Find dependency task codes
  const depCodes = useMemo(() => {
    if (!task.dependent_ids || task.dependent_ids.length === 0) return null;
    return task.dependent_ids
      .map((id) => {
        const dep = allTasks.find((t) => t.id === id);
        return dep?.task_code || `#${id}`;
      })
      .join(", ");
  }, [task.dependent_ids, allTasks]);

  return (
    <div
      className={`rounded-lg border ${tileColors.bg} ${isOverdue ? "border-red-300" : tileColors.border} p-2.5 transition-all relative overflow-hidden ${
        onClick ? "cursor-pointer hover:shadow-md hover:border-blue-300" : ""
      }`}
      style={{ minHeight: "100px" }}
      onClick={() => onClick?.(task)}
    >
      {/* Left color strip */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${tileColors.left}`} />

      {/* Task code badge */}
      {task.task_code && (
        <span className="inline-flex items-center rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white mb-1 ml-2">
          {task.task_code}
        </span>
      )}

      {/* Task name */}
      <h4 className="text-xs font-medium text-gray-900 leading-tight pl-2 mb-1.5 pr-1" title={task.name}>
        {task.name}
      </h4>

      {/* Meta row */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-gray-500 pl-2 mb-1.5">
        <StatusBadge status={task.status} />
        {task.owner_name && (
          <span className="flex items-center gap-0.5 truncate">
            <User className="h-2.5 w-2.5 flex-shrink-0" />
            <span className="truncate max-w-[60px]">{task.owner_name}</span>
          </span>
        )}
        {task.due_date && (
          <span className={`flex items-center gap-0.5 ${isOverdue ? "text-red-600 font-medium" : ""}`}>
            <Calendar className="h-2.5 w-2.5 flex-shrink-0" />
            {formatDate(task.due_date)}
          </span>
        )}
      </div>

      {/* Dependency info */}
      {depCodes && (
        <div className="flex items-center gap-1 text-[10px] text-gray-400 pl-2 mb-1">
          <Link2 className="h-2.5 w-2.5 flex-shrink-0" />
          <span>Depends: {depCodes}</span>
        </div>
      )}

      {/* Quick actions */}
      {quickActions.length > 0 && (
        <div className="flex gap-1 pl-2" onClick={(e) => e.stopPropagation()}>
          {quickActions.map((action) => (
            <button
              key={action.label}
              onClick={() => onStatusChange(task, action.status)}
              className={`rounded px-2 py-0.5 text-[10px] font-medium text-white ${action.color}`}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function KanbanBoard({
  categories,
  tasks,
  workflowId,
  onRefresh,
  onTaskClick,
}: KanbanBoardProps) {
  const [addingTo, setAddingTo] = useState<number | null>(null);
  const [form, setForm] = useState<AddTaskFormData>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.sort_order - b.sort_order),
    [categories],
  );

  const tasksByCategory = useMemo(() => {
    const map = new Map<number, Task[]>();
    for (const cat of categories) {
      map.set(cat.id, []);
    }
    for (const task of tasks) {
      const list = map.get(task.category_id);
      if (list) list.push(task);
    }
    // Sort tasks within each category by task_code
    for (const [, catTasks] of map) {
      catTasks.sort((a, b) => (a.task_code ?? "").localeCompare(b.task_code ?? ""));
    }
    return map;
  }, [categories, tasks]);

  const handleStatusChange = async (task: Task, newStatus: TaskStatus) => {
    try {
      if (newStatus === TaskStatus.COMPLETED) {
        await workflowService.completeTask(task.id);
      } else {
        await workflowService.updateTask(task.id, { status: newStatus });
      }
      onRefresh?.();
    } catch (err) {
      console.error("Status change failed:", err);
    }
  };

  const handleAddTask = async () => {
    if (!form.name.trim() || addingTo == null) return;
    setSaving(true);
    try {
      const afterTaskId = form.after_task_id ? Number(form.after_task_id) : null;
      let categoryId = addingTo;
      if (afterTaskId) {
        const afterTask = tasks.find((t) => t.id === afterTaskId);
        if (afterTask) categoryId = afterTask.category_id;
      }
      await workflowService.createTask({
        name: form.name,
        type: form.type,
        category_id: categoryId,
        workflow_id: workflowId,
        owner_id: form.owner_id ? Number(form.owner_id) : undefined,
        due_date: form.due_date || undefined,
        dependent_ids: afterTaskId ? [afterTaskId] : undefined,
      });
      setAddingTo(null);
      setForm(INITIAL_FORM);
      onRefresh?.();
    } catch (err) {
      console.error("Failed to add task:", err);
    } finally {
      setSaving(false);
    }
  };

  const totalCompleted = tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;

  return (
    <div className="space-y-2 overflow-hidden">
      {/* Summary header */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs text-gray-500">
          {totalCompleted}/{tasks.length} completed
        </span>
        <button
          onClick={() => setAddingTo(categories[0]?.id ?? null)}
          className="flex items-center gap-1 rounded-md border border-dashed border-gray-300 px-3 py-1.5 text-xs text-gray-500 hover:border-blue-400 hover:text-blue-600 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Task
        </button>
      </div>

      {/* Category columns - single global scroll */}
      <div className="flex gap-3 overflow-auto pb-2" style={{ minHeight: "300px" }}>
        {sortedCategories.map((cat) => {
          const catTasks = tasksByCategory.get(cat.id) ?? [];
          const catCompleted = catTasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
          const colors = CATEGORY_COLORS[cat.name] ?? DEFAULT_CAT_COLORS;

          return (
            <div
              key={cat.id}
              className={`flex-shrink-0 rounded-lg border ${colors.border} ${colors.bg} flex flex-col`}
              style={{ width: "220px" }}
            >
              {/* Category header */}
              <div className={`${colors.headerBg} rounded-t-lg px-3 py-2`}>
                <h3 className="text-xs font-semibold text-white truncate" title={cat.name}>
                  {cat.name}
                </h3>
                <span className="text-[10px] text-white/80">
                  {catCompleted}/{catTasks.length} ({catTasks.length > 0 ? Math.round((catCompleted / catTasks.length) * 100) : 0}%)
                </span>
                {/* Progress bar */}
                <div className="mt-1 h-1 rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-white/70"
                    style={{
                      width: `${catTasks.length > 0 ? (catCompleted / catTasks.length) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              {/* Tasks stacked vertically */}
              <div className="flex-1 p-2 space-y-2">
                {catTasks.map((task) => (
                  <KanbanTile
                    key={task.id}
                    task={task}
                    onClick={onTaskClick}
                    onStatusChange={handleStatusChange}
                    allTasks={tasks}
                  />
                ))}
                {catTasks.length === 0 && (
                  <p className="text-[10px] text-gray-400 text-center py-4">No tasks</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add task form */}
      {addingTo != null && (
        <div className="rounded-lg border border-dashed border-gray-300 p-3 space-y-2 bg-gray-50">
          <input
            type="text"
            placeholder="Task name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <select
              value={form.after_task_id}
              onChange={(e) => setForm({ ...form, after_task_id: e.target.value })}
              className="flex-1 min-w-[140px] rounded border border-gray-300 px-2 py-1.5 text-sm"
            >
              <option value="">After task... (none)</option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.task_code ? `[${task.task_code}] ` : ""}{task.name}
                </option>
              ))}
            </select>
            <select
              value={addingTo}
              onChange={(e) => setAddingTo(Number(e.target.value))}
              className="rounded border border-gray-300 px-2 py-1.5 text-sm"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as TaskType })}
              className="rounded border border-gray-300 px-2 py-1.5 text-sm"
            >
              <option value={TaskType.AUTONOMOUS}>Autonomous</option>
              <option value={TaskType.APPROVAL}>Approval</option>
              <option value={TaskType.EXTERNAL}>External</option>
            </select>
            <input
              type="date"
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              className="rounded border border-gray-300 px-2 py-1.5 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleAddTask}
              disabled={saving || !form.name.trim()}
              className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Add"}
            </button>
            <button
              onClick={() => { setAddingTo(null); setForm(INITIAL_FORM); }}
              className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
