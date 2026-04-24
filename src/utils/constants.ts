export const TASK_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  Dependent: { bg: "bg-gray-200", text: "text-gray-700" },
  Open: { bg: "bg-cyan-100", text: "text-cyan-800" },
  "In Progress": { bg: "bg-yellow-100", text: "text-yellow-800" },
  Completed: { bg: "bg-green-100", text: "text-green-800" },
  "Pending Approval": { bg: "bg-purple-100", text: "text-purple-800" },
};

export const TASK_STATUS_HEX: Record<string, string> = {
  Dependent: "#e5e7eb",
  Open: "#cffafe",
  "In Progress": "#fef9c3",
  Completed: "#dcfce7",
  "Pending Approval": "#f3e8ff",
};

export const WORKFLOW_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  DRAFT: { bg: "bg-gray-100", text: "text-gray-700" },
  PUBLISHED: { bg: "bg-blue-100", text: "text-blue-700" },
  CLOSED: { bg: "bg-gray-200", text: "text-gray-600" },
};

export const ROLES = ["ADMIN", "REQUESTER", "CONTRACTS", "BUYER", "REQUESTER_APPROVER", "VENDOR", "COST_CONTROLLER", "GOVERNANCE"] as const;

export const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string; headerBg: string }> = {
  Contracts:              { bg: "bg-blue-50",   text: "text-blue-700",   border: "border-blue-200",   headerBg: "bg-blue-600" },
  Buyer:                  { bg: "bg-amber-50",  text: "text-amber-700",  border: "border-amber-200",  headerBg: "bg-amber-600" },
  "Requester/Approver":   { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", headerBg: "bg-purple-600" },
  Vendor:                 { bg: "bg-teal-50",   text: "text-teal-700",   border: "border-teal-200",   headerBg: "bg-teal-600" },
  "Cost Controller":      { bg: "bg-rose-50",   text: "text-rose-700",   border: "border-rose-200",   headerBg: "bg-rose-600" },
  Governance:             { bg: "bg-indigo-50", text: "text-indigo-700", border: "border-indigo-200", headerBg: "bg-indigo-600" },
};
