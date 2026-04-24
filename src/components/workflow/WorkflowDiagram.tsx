import { useMemo, useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  type Node,
  type Edge,
  type NodeProps,
  Handle,
  Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { type Category, type Task } from "../../types/workflow";
import { TASK_STATUS_HEX } from "../../utils/constants";

interface WorkflowDiagramProps {
  tasks: Task[];
  categories?: Category[];
  onTaskClick?: (task: Task) => void;
}

const STATUS_BORDER_COLOR: Record<string, string> = {
  Dependent: "#9ca3af",
  Open: "#06b6d4",
  "In Progress": "#eab308",
  "Pending Approval": "#a855f7",
  Completed: "#22c55e",
};

function TaskNode({ data }: NodeProps) {
  const borderColor = STATUS_BORDER_COLOR[data.status as string] ?? "#d1d5db";
  return (
    <div
      className="rounded-md px-3 py-2 text-xs shadow-md"
      style={{
        backgroundColor: data.color as string,
        minWidth: 180,
        border: `2px solid ${borderColor}`,
      }}
    >
      <Handle type="target" position={Position.Left} className="!bg-gray-400" />
      <div className="font-bold text-slate-600 text-[10px]">{data.code as string}</div>
      <div className="font-medium text-slate-900">{data.label as string}</div>
      <div className="text-slate-700">{data.status as string}</div>
      <Handle type="source" position={Position.Right} className="!bg-gray-400" />
    </div>
  );
}

const nodeTypes = { taskNode: TaskNode };

const COLUMN_GAP = 350;
const ROW_GAP = 110;
const HEADER_HEIGHT = 40;

export function WorkflowDiagram({ tasks, categories, onTaskClick }: WorkflowDiagramProps) {
  const { nodes, edges } = useMemo(() => {
    // Group tasks by category for column positioning
    const sortedCats = categories
      ? [...categories].sort((a, b) => a.sort_order - b.sort_order)
      : [];

    const catIndexMap = new Map<number, number>();
    sortedCats.forEach((cat, idx) => catIndexMap.set(cat.id, idx));

    // Sort tasks by task_code (natural sort: C01 < C02 < C11)
    const sortedTasks = [...tasks].sort((a, b) =>
      (a.task_code ?? "").localeCompare(b.task_code ?? "", undefined, { numeric: true })
    );

    // Track per-column row count for y positioning
    const colRowCount = new Map<number, number>();

    const nodes: Node[] = [];

    // Add category header label nodes
    for (const cat of sortedCats) {
      const colIdx = catIndexMap.get(cat.id) ?? 0;
      nodes.push({
        id: `cat_header_${cat.id}`,
        type: "default",
        position: { x: colIdx * COLUMN_GAP, y: -HEADER_HEIGHT - 10 },
        data: { label: cat.name },
        style: {
          background: "#4b5563",
          color: "#fff",
          fontWeight: 600,
          fontSize: "11px",
          border: "none",
          borderRadius: "6px",
          padding: "4px 12px",
          minWidth: 180,
          textAlign: "center" as const,
        },
        selectable: false,
        draggable: false,
      });
    }

    for (const task of sortedTasks) {
      const colIdx = catIndexMap.get(task.category_id) ?? 0;
      const rowIdx = colRowCount.get(colIdx) ?? 0;
      colRowCount.set(colIdx, rowIdx + 1);

      nodes.push({
        id: String(task.id),
        type: "taskNode",
        position: {
          x: colIdx * COLUMN_GAP,
          y: rowIdx * ROW_GAP,
        },
        data: {
          label: task.name,
          code: task.task_code ?? "",
          status: task.status,
          color: TASK_STATUS_HEX[task.status] ?? "#e0e0e0",
        },
      });
    }

    const edges: Edge[] = [];
    const edgeColor = "#6b7280";
    for (const task of sortedTasks) {
      if (task.dependent_ids) {
        for (const depId of task.dependent_ids) {
          edges.push({
            id: `e${depId}-${task.id}`,
            source: String(depId),
            target: String(task.id),
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor },
            style: { stroke: edgeColor, strokeWidth: 2 },
          });
        }
      }
    }

    return { nodes, edges };
  }, [tasks, categories]);

  const onInit = useCallback(() => {
    // ReactFlow is ready
  }, []);

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      if (!onTaskClick) return;
      const task = tasks.find((t) => String(t.id) === node.id);
      if (task) onTaskClick(task);
    },
    [onTaskClick, tasks],
  );

  return (
    <div className="h-[500px] w-full rounded-lg bg-white border border-gray-200">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onInit={onInit}
        onNodeClick={handleNodeClick}
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#e5e7eb" gap={20} />
        <Controls />
      </ReactFlow>
    </div>
  );
}
