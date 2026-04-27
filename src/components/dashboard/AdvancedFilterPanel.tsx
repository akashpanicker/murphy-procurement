import { useState, useEffect } from "react";
import { SlidePanel } from "../common/SlidePanel";

export interface AdvancedFilters {
  vendor_name?: string;
  priority?: string;
  assigned_to?: string;
  requestor?: string;
  notes_action_items?: string;
  follow_up_date_from?: string;
  follow_up_date_to?: string;
  request_start_date_from?: string;
  request_start_date_to?: string;
  triage_date_from?: string;
  triage_date_to?: string;
  due_date_from?: string;
  due_date_to?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentFilters: AdvancedFilters;
  onApply: (filters: AdvancedFilters) => void;
  onClear: () => void;
}

export function AdvancedFilterPanel({ isOpen, onClose, currentFilters, onApply, onClear }: Props) {
  const [draft, setDraft] = useState<AdvancedFilters>({});

  useEffect(() => {
    if (isOpen) setDraft({ ...currentFilters });
  }, [isOpen, currentFilters]);

  const set = (key: keyof AdvancedFilters, value: string) =>
    setDraft((prev) => ({ ...prev, [key]: value || undefined }));

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  const handleClear = () => {
    setDraft({});
    onClear();
    onClose();
  };

  return (
    <SlidePanel
      isOpen={isOpen}
      onClose={onClose}
      title="Advanced Filters"
      footer={
        <div className="flex gap-3">
          <button
            onClick={handleApply}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Apply Filters
          </button>
          <button
            onClick={handleClear}
            className="rounded-md px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
          >
            Clear All
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Vendor Name */}
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Vendor Name</label>
          <input
            type="text"
            value={draft.vendor_name || ""}
            onChange={(e) => set("vendor_name", e.target.value)}
            placeholder="Search vendor..."
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Priority */}
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Priority</label>
          <select
            value={draft.priority || ""}
            onChange={(e) => set("priority", e.target.value)}
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="">All</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        {/* Assigned To */}
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Assigned To</label>
          <input
            type="text"
            value={draft.assigned_to || ""}
            onChange={(e) => set("assigned_to", e.target.value)}
            placeholder="Search assigned to..."
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Requestor */}
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Requestor</label>
          <input
            type="text"
            value={draft.requestor || ""}
            onChange={(e) => set("requestor", e.target.value)}
            placeholder="Search requestor..."
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Notes / Action Items */}
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Notes / Action Items</label>
          <input
            type="text"
            value={draft.notes_action_items || ""}
            onChange={(e) => set("notes_action_items", e.target.value)}
            placeholder="Search notes..."
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Follow-up Date */}
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Follow-up Date</label>
          <div className="flex gap-2">
            <input
              type="date"
              value={draft.follow_up_date_from || ""}
              onChange={(e) => set("follow_up_date_from", e.target.value)}
              className="flex-1 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <span className="self-center text-xs text-gray-400">to</span>
            <input
              type="date"
              value={draft.follow_up_date_to || ""}
              onChange={(e) => set("follow_up_date_to", e.target.value)}
              className="flex-1 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Request Start Date */}
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Request Start Date</label>
          <div className="flex gap-2">
            <input
              type="date"
              value={draft.request_start_date_from || ""}
              onChange={(e) => set("request_start_date_from", e.target.value)}
              className="flex-1 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <span className="self-center text-xs text-gray-400">to</span>
            <input
              type="date"
              value={draft.request_start_date_to || ""}
              onChange={(e) => set("request_start_date_to", e.target.value)}
              className="flex-1 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Triage Date */}
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Triage Date</label>
          <div className="flex gap-2">
            <input
              type="date"
              value={draft.triage_date_from || ""}
              onChange={(e) => set("triage_date_from", e.target.value)}
              className="flex-1 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <span className="self-center text-xs text-gray-400">to</span>
            <input
              type="date"
              value={draft.triage_date_to || ""}
              onChange={(e) => set("triage_date_to", e.target.value)}
              className="flex-1 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Due Date */}
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-500">Due Date</label>
          <div className="flex gap-2">
            <input
              type="date"
              value={draft.due_date_from || ""}
              onChange={(e) => set("due_date_from", e.target.value)}
              className="flex-1 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <span className="self-center text-xs text-gray-400">to</span>
            <input
              type="date"
              value={draft.due_date_to || ""}
              onChange={(e) => set("due_date_to", e.target.value)}
              className="flex-1 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </SlidePanel>
  );
}
