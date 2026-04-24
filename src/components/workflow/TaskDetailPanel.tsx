import { useState, useEffect } from "react";
import { type Task, TaskStatus, TaskType } from "../../types/workflow";
import { SlidePanel } from "../common/SlidePanel";
import { StatusBadge } from "../common/StatusBadge";
import { workflowService } from "../../services/workflowService";
import { userService } from "../../services/userService";

interface UserOption {
  id: number;
  name: string;
}

interface TaskDetailPanelProps {
  task: Task;
  onClose: () => void;
  onRefresh: () => void;
  allTasks?: Task[];
}

export function TaskDetailPanel({ task, onClose, onRefresh, allTasks }: TaskDetailPanelProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [ownerId, setOwnerId] = useState<number | null>(task.owner_id);

  // Local state for type and due date (Issue 7 – save button)
  const [localType, setLocalType] = useState<TaskType>(task.type as TaskType);
  const [localDueDate, setLocalDueDate] = useState<string>(
    task.due_date ? task.due_date.split("T")[0] : ""
  );
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    userService.list().then((list) => {
      setUsers(list.map((u) => ({ id: u.id, name: u.name })));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setOwnerId(task.owner_id);
  }, [task.owner_id]);

  useEffect(() => {
    setLocalType(task.type as TaskType);
    setLocalDueDate(task.due_date ? task.due_date.split("T")[0] : "");
    setHasChanges(false);
  }, [task.id, task.type, task.due_date]);

  const handleAction = async (action: () => Promise<unknown>) => {
    setLoading(true);
    setError(null);
    try {
      await action();
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = (newStatus: TaskStatus) => {
    handleAction(() => workflowService.updateTask(task.id, { status: newStatus }));
  };

  const handleOwnerChange = async (newOwnerId: number | null) => {
    setOwnerId(newOwnerId);
    try {
      await workflowService.updateTask(task.id, { owner_id: newOwnerId } as Partial<Task>);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update owner");
      setOwnerId(task.owner_id);
    }
  };

  const isCompleted = task.status === TaskStatus.COMPLETED;
  const canStartTask = task.status === TaskStatus.OPEN;
  const canComplete = task.status === TaskStatus.IN_PROGRESS && task.type === TaskType.AUTONOMOUS;
  const canSubmitForApproval = task.status === TaskStatus.IN_PROGRESS && task.type === TaskType.APPROVAL;
  const canApprove = task.status === TaskStatus.PENDING_APPROVAL;

  const footer = (
    <div className="space-y-2">
      {canStartTask && (
        <button
          onClick={() => handleStatusChange(TaskStatus.IN_PROGRESS)}
          disabled={loading}
          className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Updating..." : "Start Task"}
        </button>
      )}
      {canComplete && (
        <button
          onClick={() => handleAction(() => workflowService.completeTask(task.id))}
          disabled={loading}
          className="w-full rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
        >
          {loading ? "Completing..." : "Complete Task"}
        </button>
      )}
      {canSubmitForApproval && (
        <button
          onClick={() => handleAction(() => workflowService.submitForApproval(task.id))}
          disabled={loading}
          className="w-full rounded-lg bg-yellow-500 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-600 disabled:opacity-50"
        >
          {loading ? "Submitting..." : "Submit for Approval"}
        </button>
      )}
      {canApprove && (
        <div className="flex gap-2">
          <button
            onClick={() => handleAction(() => workflowService.approveTask(task.id, true))}
            disabled={loading}
            className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          >
            Approve
          </button>
          <button
            onClick={() => handleAction(() => workflowService.approveTask(task.id, false))}
            disabled={loading}
            className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      )}
    </div>
  );

  return (
    <SlidePanel
      isOpen={true}
      onClose={onClose}
      title="Task Details"
      footer={footer}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          {task.task_code && (
            <span className="inline-flex items-center rounded bg-blue-600 px-2 py-0.5 text-xs font-bold text-white">
              {task.task_code}
            </span>
          )}
          <h3 className="text-base font-semibold text-gray-900">{task.name}</h3>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Status</label>
          <StatusBadge status={task.status} />
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Type</label>
          {isCompleted ? (
            <span className="inline-flex items-center rounded bg-gray-100 px-2 py-1 text-sm text-gray-700">
              {task.type}
            </span>
          ) : (
            <select
              value={localType}
              onChange={(e) => {
                setLocalType(e.target.value as TaskType);
                setHasChanges(true);
              }}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value={TaskType.AUTONOMOUS}>Autonomous</option>
              <option value={TaskType.APPROVAL}>Approval</option>
              <option value={TaskType.EXTERNAL}>External</option>
            </select>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Owner</label>
          {isCompleted ? (
            <p className="text-sm text-gray-900">
              {task.owner_name || (task.owner_id ? `User #${task.owner_id}` : "Unassigned")}
            </p>
          ) : users.length > 0 ? (
            <select
              value={ownerId ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                handleOwnerChange(val ? Number(val) : null);
              }}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          ) : (
            <p className="text-sm text-gray-900">
              {task.owner_name || (task.owner_id ? `User #${task.owner_id}` : "Unassigned")}
            </p>
          )}
        </div>

        {task.approver_id && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Approver</label>
            <p className="text-sm text-gray-900">
              {task.approver_name || `User #${task.approver_id}`}
            </p>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Due Date</label>
          {isCompleted ? (
            <p className="text-sm text-gray-900">
              {task.due_date ? new Date(task.due_date).toLocaleDateString() : "—"}
            </p>
          ) : (
            <input
              type="date"
              value={localDueDate}
              onChange={(e) => {
                setLocalDueDate(e.target.value);
                setHasChanges(true);
              }}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            />
          )}
        </div>

        {task.comment && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Comments</label>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{task.comment}</p>
          </div>
        )}

        {task.dependent_ids && task.dependent_ids.length > 0 && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Depends On</label>
            <p className="text-sm text-gray-700">
              {task.dependent_ids
                .map((id) => {
                  const dep = allTasks?.find((t) => t.id === id);
                  return dep?.task_code || `#${id}`;
                })
                .join(", ")}
            </p>
          </div>
        )}

        {hasChanges && !isCompleted && (
          <button
            onClick={() =>
              handleAction(async () => {
                await workflowService.updateTask(task.id, {
                  type: localType,
                  due_date: localDueDate || null,
                } as Partial<Task>);
                setHasChanges(false);
              })
            }
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Saving..." : "Save Changes"}
          </button>
        )}

        {error && (
          <div className="rounded-md bg-red-50 border border-red-200 p-3">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}
      </div>
    </SlidePanel>
  );
}
