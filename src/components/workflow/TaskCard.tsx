import { type Task, TaskStatus, TaskType } from "../../types/workflow";
import { StatusBadge } from "../common/StatusBadge";
import { formatDate } from "../../utils/helpers";

interface TaskCardProps {
  task: Task;
  onClick?: (task: Task) => void;
  onAction?: (task: Task, action: "start" | "complete") => void;
}

export function TaskCard({ task, onClick, onAction }: TaskCardProps) {
  const canStart = task.status === TaskStatus.OPEN;
  const canComplete =
    task.status === TaskStatus.IN_PROGRESS && task.type === TaskType.AUTONOMOUS;

  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 ${
        onClick ? "cursor-pointer hover:bg-blue-50 transition-colors" : ""
      }`}
      onClick={() => onClick?.(task)}
    >
      {/* Task name + meta */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-gray-900">
            {task.name}
          </span>
          <StatusBadge status={task.status} />
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <span className="inline-flex items-center rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600">
            {task.type}
          </span>
          {task.owner_name ? (
            <span>{task.owner_name}</span>
          ) : task.owner_id ? (
            <span>Owner #{task.owner_id}</span>
          ) : (
            <span className="italic text-gray-400">Unassigned</span>
          )}
          {task.due_date && <span>Due: {formatDate(task.due_date)}</span>}
        </div>
      </div>

      {/* Inline action buttons */}
      <div
        className="flex items-center gap-2 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {canStart && (
          <button
            onClick={() => onAction?.(task, "start")}
            className="rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            Start
          </button>
        )}
        {canComplete && (
          <button
            onClick={() => onAction?.(task, "complete")}
            className="rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700"
          >
            Complete
          </button>
        )}
      </div>
    </div>
  );
}
