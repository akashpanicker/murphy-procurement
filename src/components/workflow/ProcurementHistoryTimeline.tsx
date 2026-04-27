import { PROCUREMENT_FORM_SECTIONS } from "../../types/document";
import type { ProcurementHistoryEntry } from "../../services/workflowService";

// Build lookups from field key to human-readable label and field type
const fieldKeyToLabel: Record<string, string> = {};
const fieldKeyToType: Record<string, string> = {};
for (const section of PROCUREMENT_FORM_SECTIONS) {
  for (const field of section.fields) {
    fieldKeyToLabel[field.key] = field.label;
    fieldKeyToType[field.key] = field.type;
  }
}

/** Format a value for display — converts booleans to Yes/No */
function formatValue(key: string, val: string | null): string | null {
  if (val == null) return null;
  const t = fieldKeyToType[key];
  if (t === "boolean") {
    const lower = val.toLowerCase();
    return lower === "true" || lower === "1" ? "Yes" : "No";
  }
  // Also handle fields that store true/false as strings (dropdown booleans)
  if (val.toLowerCase() === "true") return "Yes";
  if (val.toLowerCase() === "false") return "No";
  return val;
}

function formatLabel(key: string): string {
  return fieldKeyToLabel[key] || key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

interface Props {
  entries: ProcurementHistoryEntry[];
}

export function ProcurementHistoryTimeline({ entries }: Props) {
  if (entries.length === 0) {
    return (
      <p className="text-sm text-gray-500 py-12 text-center">
        No edit history available.
      </p>
    );
  }

  return (
    <div className="relative space-y-0">
      {/* Vertical line */}
      <div className="absolute left-3 top-2 bottom-2 w-px bg-gray-200" />

      {entries.map((entry) => {
        const fieldKeys = Object.keys(entry.changed_fields);
        const isCreated = entry.action === "created";

        return (
          <div key={entry.id} className="relative pl-8 pb-6">
            {/* Dot */}
            <div
              className={`absolute left-1.5 top-1.5 h-3 w-3 rounded-full border-2 ${
                isCreated
                  ? "border-green-500 bg-green-100"
                  : "border-blue-500 bg-blue-100"
              }`}
            />

            {/* Header */}
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-sm font-medium text-gray-900">
                {entry.user_name}
              </span>
              <span className="text-xs text-gray-500">
                {isCreated ? "created the request" : `updated ${fieldKeys.length} field${fieldKeys.length !== 1 ? "s" : ""}`}
              </span>
              <span
                className="ml-auto text-xs text-gray-400 flex-shrink-0"
                title={new Date(entry.created_at).toLocaleString()}
              >
                {timeAgo(entry.created_at)}
              </span>
            </div>

            {/* Changed fields */}
            {fieldKeys.length > 0 && (
              <div className="mt-1 space-y-1">
                {fieldKeys.map((key) => {
                  const change = entry.changed_fields[key];
                  return (
                    <div key={key} className="text-xs text-gray-600">
                      <span className="font-medium text-gray-700">
                        {formatLabel(key)}
                      </span>
                      {": "}
                      {change.old == null ? (
                        <span>
                          set to{" "}
                          <span className="inline-block rounded bg-green-50 px-1 py-0.5 text-green-700">
                            {formatValue(key, change.new)}
                          </span>
                        </span>
                      ) : (
                        <span>
                          <span className="inline-block rounded bg-red-50 px-1 py-0.5 text-red-700 line-through">
                            {formatValue(key, change.old)}
                          </span>
                          {" \u2192 "}
                          <span className="inline-block rounded bg-green-50 px-1 py-0.5 text-green-700">
                            {formatValue(key, change.new)}
                          </span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
