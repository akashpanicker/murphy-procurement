import { useEffect, useRef } from "react";
import { gantt } from "dhtmlx-gantt";
import "dhtmlx-gantt/codebase/dhtmlxgantt.css";
import { type Category, type Task } from "../../types/workflow";

interface GanttChartProps {
  tasks: Task[];
  categories?: Category[];
}

export function GanttChart({ tasks, categories }: GanttChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Dark theme configuration
    gantt.config.columns = [
      { name: "text", label: "Task Name", width: "*", tree: true },
      { name: "start_date", label: "Start", align: "center", width: 90 },
      { name: "duration", label: "Days", align: "center", width: 50 },
    ];

    gantt.config.date_format = "%Y-%m-%d";
    gantt.config.readonly = true;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    gantt.templates.task_class = (_start: Date, _end: Date, task: any) => {
      switch (task.status) {
        case "Completed":
          return "gantt-task-completed";
        case "In Progress":
          return "gantt-task-in-progress";
        case "Open":
          return "gantt-task-open";
        case "Pending Approval":
          return "gantt-task-pending";
        default:
          return "gantt-task-dependent";
      }
    };

    gantt.init(containerRef.current);

    const today = new Date().toISOString().split("T")[0];

    // Build gantt data with category grouping
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ganttTasks: any[] = [];

    const sortedCats = categories
      ? [...categories].sort((a, b) => a.sort_order - b.sort_order)
      : [];

    // Build category sort-order lookup
    const catSortMap = new Map<number, number>();
    for (const cat of sortedCats) {
      catSortMap.set(cat.id, cat.sort_order);
    }

    // Sort tasks by category sort_order first, then by task_code within each category
    const sortedTaskList = [...tasks].sort((a, b) => {
      const catA = catSortMap.get(a.category_id) ?? 0;
      const catB = catSortMap.get(b.category_id) ?? 0;
      if (catA !== catB) return catA - catB;
      return (a.task_code ?? "").localeCompare(b.task_code ?? "", undefined, { numeric: true });
    });

    if (sortedCats.length > 0) {
      // Add category parent rows
      for (const cat of sortedCats) {
        ganttTasks.push({
          id: `cat_${cat.id}`,
          text: cat.name,
          start_date: today,
          duration: 1,
          open: true,
          type: "project",
        });
      }

      // Add tasks nested under categories
      for (const task of sortedTaskList) {
        const codePrefix = task.task_code ? `[${task.task_code}] ` : "";
        ganttTasks.push({
          id: task.id,
          text: `${codePrefix}${task.name}`,
          start_date: task.due_date ?? today,
          duration: 1,
          status: task.status,
          parent: `cat_${task.category_id}`,
        });
      }
    } else {
      // Fallback: flat list sorted by task_code
      for (const task of sortedTaskList) {
        const codePrefix = task.task_code ? `[${task.task_code}] ` : "";
        ganttTasks.push({
          id: task.id,
          text: `${codePrefix}${task.name}`,
          start_date: task.due_date ?? today,
          duration: 1,
          status: task.status,
        });
      }
    }

    const links: { id: string; source: number; target: number; type: string }[] = [];
    for (const task of tasks) {
      if (task.dependent_ids) {
        for (const depId of task.dependent_ids) {
          links.push({
            id: `${depId}-${task.id}`,
            source: depId,
            target: task.id,
            type: "0",
          });
        }
      }
    }

    gantt.parse({ data: ganttTasks, links });

    return () => {
      gantt.clearAll();
    };
  }, [tasks, categories]);

  return (
    <div
      ref={containerRef}
      className="h-[500px] w-full rounded-lg bg-white border border-gray-200"
      style={{ overflow: "hidden" }}
    />
  );
}
