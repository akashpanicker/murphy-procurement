import { useState, useRef, useEffect } from "react";
import { Columns2 } from "lucide-react";

export type OptionalColumnKey =
  | "assigned_to"
  | "notes_action_items"
  | "follow_up_date"
  | "priority"
  | "requestor"
  | "request_start_date"
  | "triage_date"
  | "vendor_name";

export const OPTIONAL_COLUMNS: { key: OptionalColumnKey; label: string }[] = [
  { key: "priority", label: "Priority" },
  { key: "assigned_to", label: "Assigned To" },
  { key: "requestor", label: "Requestor" },
  { key: "vendor_name", label: "Vendor Name" },
  { key: "follow_up_date", label: "Follow-up Date" },
  { key: "request_start_date", label: "Request Start Date" },
  { key: "triage_date", label: "Triage Date" },
  { key: "notes_action_items", label: "Notes / Action Items" },
];

interface Props {
  visibleCols: Set<OptionalColumnKey>;
  onChange: (cols: Set<OptionalColumnKey>) => void;
}

export function ColumnSelector({ visibleCols, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const toggle = (key: OptionalColumnKey) => {
    const next = new Set(visibleCols);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(next);
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm ${
          visibleCols.size > 0
            ? "border-blue-500 bg-blue-50 text-blue-700"
            : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
        }`}
        title="Toggle optional columns"
      >
        <Columns2 className="h-4 w-4" />
        Update Columns
        {visibleCols.size > 0 && (
          <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
            {visibleCols.size}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
          {OPTIONAL_COLUMNS.map((col) => (
            <label
              key={col.key}
              className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-gray-50"
            >
              <input
                type="checkbox"
                checked={visibleCols.has(col.key)}
                onChange={() => toggle(col.key)}
                className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
              />
              {col.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
