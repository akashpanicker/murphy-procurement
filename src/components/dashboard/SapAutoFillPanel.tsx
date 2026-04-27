import { useState, useEffect } from "react";
import { SlidePanel } from "../common/SlidePanel";
import api from "../../services/api";
import {
  Settings,
  FileSpreadsheet,
  Check,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";

interface SapAutoFillPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onApplied?: () => void;
}

interface ColumnMappingEntry {
  excelCol: string;
  procField: string;
}

interface MatchedRecord {
  workflow_id: number;
  workflow_name: string;
  match_value: string;
  fields: { field_name: string; current_value: string; new_value: string }[];
}

interface ApplyResult {
  updated: number;
  errors: string[];
}

const STEPS = [
  { key: 1, label: "Configure", icon: Settings },
  { key: 2, label: "Preview", icon: FileSpreadsheet },
  { key: 3, label: "Apply", icon: Check },
] as const;

export function SapAutoFillPanel({ isOpen, onClose, onApplied }: SapAutoFillPanelProps) {
  // Wizard step
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Config state
  const [sheetUrl, setSheetUrl] = useState("");
  const [worksheetName, setWorksheetName] = useState("Sheet1");
  const [_columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [mappingEntries, setMappingEntries] = useState<ColumnMappingEntry[]>([
    { excelCol: "", procField: "" },
  ]);
  const [matchExcelCol, setMatchExcelCol] = useState("");
  const [matchProcField, setMatchProcField] = useState("");
  const [oauthEmail, setOauthEmail] = useState("");
  const [oauthAuthorizedAt, setOauthAuthorizedAt] = useState("");
  const [mappableFields, setMappableFields] = useState<string[]>([]);

  // Preview state
  const [matched, setMatched] = useState<MatchedRecord[]>([]);
  const [totalExcelRows, setTotalExcelRows] = useState(0);
  const [_headers, setHeaders] = useState<string[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  // Dirty tracking — save button disabled until changes
  const [isDirty, setIsDirty] = useState(false);

  // Loading / feedback
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [applyResult, setApplyResult] = useState<ApplyResult | null>(null);

  // ── Load config when panel opens ──────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setError("");
    setSuccess("");
    setApplyResult(null);
    fetchConfig();
  }, [isOpen]);

  const fetchConfig = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/sap-sheet/config");
      setSheetUrl(data.sheet_url || "");
      setWorksheetName(data.worksheet_name || "Sheet1");
      setMatchExcelCol(data.match_excel_col || "");
      setMatchProcField(data.match_procurement_field || "");
      setOauthEmail(data.oauth_email || "");
      setOauthAuthorizedAt(data.oauth_authorized_at || "");
      setMappableFields(data.mappable_fields || []);

      const mapping: Record<string, string> = data.column_mapping || {};
      setColumnMapping(mapping);
      const entries = Object.entries(mapping).map(([excelCol, procField]) => ({
        excelCol,
        procField,
      }));
      setMappingEntries(entries.length > 0 ? entries : [{ excelCol: "", procField: "" }]);
    } catch {
      setError("Failed to load configuration.");
    } finally {
      setLoading(false);
    }
  };

  // ── Save config (Step 1) ──────────────────────────────────────────
  const saveConfig = async () => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const mapping: Record<string, string> = {};
      for (const entry of mappingEntries) {
        if (entry.excelCol.trim() && entry.procField) {
          mapping[entry.excelCol.trim()] = entry.procField;
        }
      }
      setColumnMapping(mapping);

      await api.put("/sap-sheet/config", {
        sheet_url: sheetUrl,
        worksheet_name: worksheetName,
        column_mapping: mapping,
        match_excel_col: matchExcelCol,
        match_procurement_field: matchProcField,
      });
      setSuccess("Configuration saved.");
      setIsDirty(false);
    } catch {
      setError("Failed to save configuration.");
    } finally {
      setSaving(false);
    }
  };

  // ── Preview (Step 2) ──────────────────────────────────────────────
  const fetchPreview = async () => {
    setPreviewing(true);
    setError("");
    setMatched([]);
    setSelected(new Set());
    try {
      const { data } = await api.post("/sap-sheet/preview");
      setMatched(data.matched || []);
      setTotalExcelRows(data.total_excel_rows || 0);
      setHeaders(data.headers || []);
      const allIds = new Set<number>((data.matched || []).map((r: MatchedRecord) => r.workflow_id));
      setSelected(allIds);
    } catch {
      setError("Failed to load preview.");
    } finally {
      setPreviewing(false);
    }
  };

  // ── Apply (Step 3) ────────────────────────────────────────────────
  const applyChanges = async () => {
    setApplying(true);
    setError("");
    setApplyResult(null);
    try {
      const records = matched
        .filter((r) => selected.has(r.workflow_id))
        .map((r) => ({
          workflow_id: r.workflow_id,
          fields: Object.fromEntries(r.fields.map((f) => [f.field_name, f.new_value])),
        }));
      const { data } = await api.post("/sap-sheet/apply", { records });
      setApplyResult({ updated: data.updated || 0, errors: data.errors || [] });
      setSuccess(`Updated ${data.updated || 0} records.`);
      onApplied?.();
    } catch {
      setError("Failed to apply changes.");
    } finally {
      setApplying(false);
    }
  };

  // ── Step navigation ───────────────────────────────────────────────
  const goNext = () => {
    if (step === 1) {
      setStep(2);
      fetchPreview();
    } else if (step === 2) {
      setStep(3);
      applyChanges();
    }
  };

  const goBack = () => {
    setError("");
    setSuccess("");
    if (step === 2) setStep(1);
    if (step === 3) setStep(2);
  };

  // ── Column mapping helpers ────────────────────────────────────────
  const updateMappingEntry = (idx: number, field: keyof ColumnMappingEntry, value: string) => {
    setMappingEntries((prev) => prev.map((e, i) => (i === idx ? { ...e, [field]: value } : e)));
    setIsDirty(true);
  };

  const addMappingEntry = () => {
    setMappingEntries((prev) => [...prev, { excelCol: "", procField: "" }]);
    setIsDirty(true);
  };

  const removeMappingEntry = (idx: number) => {
    setMappingEntries((prev) => prev.filter((_, i) => i !== idx));
    setIsDirty(true);
  };

  // ── Selection helpers (Step 2) ────────────────────────────────────
  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === matched.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(matched.map((r) => r.workflow_id)));
    }
  };

  // ── Button disabled checks ────────────────────────────────────────
  const isConfigValid = sheetUrl.trim().length > 0 && matchExcelCol.trim().length > 0 && matchProcField.trim().length > 0;
  const nextDisabled =
    (step === 1 && !isConfigValid) ||
    (step === 2 && selected.size === 0) ||
    step === 3;

  // ── OAuth authorize ───────────────────────────────────────────────
  const handleAuthorize = async () => {
    try {
      const { data } = await api.get("/sap-sheet/auth-url");
      window.open(data.url, "_blank", "noopener");
    } catch {
      setError("Failed to get authorization URL");
    }
  };

  // ── Stepper ───────────────────────────────────────────────────────
  const renderStepper = () => (
    <div className="mb-6">
      <div className="flex items-center justify-between">
        {STEPS.map((s, idx) => {
          const StepIcon = s.icon;
          const isActive = step === s.key;
          const isCompleted = step > s.key;
          return (
            <div key={s.key} className="flex flex-1 items-center">
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium ${
                    isCompleted
                      ? "bg-green-100 text-green-600"
                      : isActive
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-400"
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : <StepIcon className="h-4 w-4" />}
                </div>
                <span
                  className={`mt-1 text-xs font-medium ${
                    isActive ? "text-blue-600" : isCompleted ? "text-green-600" : "text-gray-400"
                  }`}
                >
                  {s.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  className={`mx-2 h-0.5 flex-1 ${
                    step > s.key ? "bg-green-400" : "bg-gray-200"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  // ── Step 1: Configure ─────────────────────────────────────────────
  const renderStep1 = () => (
    <div className="space-y-5">
      {/* Sheet URL */}
      <div>
        <label className="mb-1 block text-xs font-medium text-gray-500">OneDrive Sheet URL</label>
        <input
          type="text"
          value={sheetUrl}
          onChange={(e) => { setSheetUrl(e.target.value); setIsDirty(true); }}
          placeholder="https://..."
          className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Worksheet Name */}
      <div>
        <label className="mb-1 block text-xs font-medium text-gray-500">Worksheet Name</label>
        <input
          type="text"
          value={worksheetName}
          onChange={(e) => { setWorksheetName(e.target.value); setIsDirty(true); }}
          placeholder="Sheet1"
          className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* OAuth Status */}
      <div>
        <label className="mb-1 block text-xs font-medium text-gray-500">OneDrive Authorization</label>
        <div className="flex items-center gap-3">
          {oauthAuthorizedAt ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700">
              <Check className="h-3 w-3" />
              Authorized{oauthEmail ? ` (${oauthEmail})` : ""}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-500">
              Not authorized
            </span>
          )}
          <button
            type="button"
            onClick={handleAuthorize}
            className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <ExternalLink className="h-3 w-3" />
            Authorize OneDrive
          </button>
        </div>
      </div>

      {/* Column Mapping */}
      <div>
        <label className="mb-2 block text-xs font-medium text-gray-500">Column Mapping</label>
        <p className="text-[10px] text-gray-400 mb-2">Select one row as the <strong>Match Key</strong> — used to join Excel rows with procurement records.</p>
        <div className="space-y-2">
          {mappingEntries.map((entry, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <label className="flex items-center gap-1 shrink-0 cursor-pointer" title="Use as match key">
                <input
                  type="radio"
                  name="matchKey"
                  checked={matchExcelCol === entry.excelCol && matchProcField === entry.procField && entry.excelCol !== ""}
                  onChange={() => { setMatchExcelCol(entry.excelCol); setMatchProcField(entry.procField); setIsDirty(true); }}
                  className="h-3.5 w-3.5 text-blue-600 border-gray-300"
                />
                <span className="text-[10px] text-gray-400">Key</span>
              </label>
              <input
                type="text"
                value={entry.excelCol}
                onChange={(e) => {
                  const old = entry.excelCol;
                  updateMappingEntry(idx, "excelCol", e.target.value);
                  if (matchExcelCol === old) setMatchExcelCol(e.target.value);
                }}
                placeholder="Excel Column Name"
                className="flex-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
              <span className="text-xs text-gray-400">&rarr;</span>
              <select
                value={entry.procField}
                onChange={(e) => {
                  const old = entry.procField;
                  updateMappingEntry(idx, "procField", e.target.value);
                  if (matchProcField === old) setMatchProcField(e.target.value);
                }}
                className="flex-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="">Select field...</option>
                {mappableFields.map((f) => (
                  <option key={f} value={f}>
                    {f.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => removeMappingEntry(idx)}
                disabled={mappingEntries.length <= 1}
                className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addMappingEntry}
          className="mt-2 text-xs font-medium text-blue-600 hover:text-blue-700"
        >
          + Add mapping
        </button>
      </div>

      {/* Save Button */}
      {isDirty && (
        <button
          type="button"
          onClick={saveConfig}
          disabled={saving}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Configuration"}
        </button>
      )}
    </div>
  );

  // ── Step 2: Preview ───────────────────────────────────────────────
  const renderStep2 = () => {
    if (previewing) {
      return (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="mt-3 text-sm text-gray-500">Loading preview...</p>
        </div>
      );
    }

    if (matched.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-12 text-gray-400">
          <FileSpreadsheet className="h-10 w-10 mb-2" />
          <p className="text-sm">No matched records found.</p>
          {totalExcelRows > 0 && (
            <p className="mt-1 text-xs text-gray-400">{totalExcelRows} rows in Excel sheet</p>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {/* Summary + select toggle */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500">
            {selected.size} of {matched.length} selected
            {totalExcelRows > 0 && <> &middot; {totalExcelRows} Excel rows</>}
          </span>
          <button
            type="button"
            onClick={toggleSelectAll}
            className="text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            {selected.size === matched.length ? "Deselect All" : "Select All"}
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="w-10 px-3 py-2 text-left">
                  <input
                    type="checkbox"
                    checked={selected.size === matched.length && matched.length > 0}
                    onChange={toggleSelectAll}
                    className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                </th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Workflow</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Match Value</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Fields to Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {matched.map((record) => (
                <tr key={record.workflow_id} className="hover:bg-gray-50">
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={selected.has(record.workflow_id)}
                      onChange={() => toggleSelect(record.workflow_id)}
                      className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </td>
                  <td className="px-3 py-2 text-xs text-gray-900 font-medium whitespace-nowrap">
                    {record.workflow_name}
                  </td>
                  <td className="px-3 py-2 text-xs text-gray-600 whitespace-nowrap">
                    {record.match_value}
                  </td>
                  <td className="px-3 py-2">
                    <div className="space-y-0.5">
                      {record.fields.map((f, fi) => (
                        <div key={fi} className="text-xs text-gray-600">
                          <span className="font-medium text-gray-700">{f.field_name}:</span>{" "}
                          <span className="text-gray-400">{f.current_value || "(empty)"}</span>
                          <span className="mx-1 text-gray-300">&rarr;</span>
                          <span className="text-blue-600">{f.new_value}</span>
                        </div>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // ── Step 3: Apply ─────────────────────────────────────────────────
  const renderStep3 = () => {
    if (applying) {
      return (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="mt-3 text-sm text-gray-500">Applying changes...</p>
        </div>
      );
    }

    if (applyResult) {
      return (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
            <Check className="h-6 w-6 text-green-600" />
          </div>
          <p className="mt-4 text-sm font-medium text-gray-900">
            Updated {applyResult.updated} records
          </p>
          {applyResult.errors.length > 0 && (
            <div className="mt-3 w-full rounded-lg border border-red-200 bg-red-50 p-3">
              <p className="mb-1 text-xs font-medium text-red-700">Errors:</p>
              {applyResult.errors.map((err, i) => (
                <p key={i} className="text-xs text-red-600">
                  {err}
                </p>
              ))}
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  // ── Error / success banners ───────────────────────────────────────
  const renderBanner = () => (
    <>
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
        </div>
      )}
      {success && !error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">
          <Check className="h-4 w-4 flex-shrink-0" />
          {success}
        </div>
      )}
    </>
  );

  // ── Footer buttons ────────────────────────────────────────────────
  const footer = (
    <div className="flex items-center justify-between">
      <button
        type="button"
        onClick={goBack}
        disabled={step === 1}
        className="inline-flex items-center gap-1 rounded-md px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <ChevronLeft className="h-4 w-4" />
        Back
      </button>
      {step === 3 ? (
        <button
          type="button"
          onClick={onClose}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Close
        </button>
      ) : (
        <button
          type="button"
          onClick={goNext}
          disabled={nextDisabled}
          className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {step === 2 ? "Apply" : "Next"}
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  // ── Render ────────────────────────────────────────────────────────
  return (
    <SlidePanel
      isOpen={isOpen}
      onClose={onClose}
      title="SAP Sheet Auto-Fill"
      width="lg"
      footer={footer}
    >
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="mt-3 text-sm text-gray-500">Loading configuration...</p>
        </div>
      ) : (
        <>
          {renderStepper()}
          {renderBanner()}
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
        </>
      )}
    </SlidePanel>
  );
}
