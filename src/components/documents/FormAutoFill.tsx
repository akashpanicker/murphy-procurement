import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PROCUREMENT_FORM_SECTIONS, type ProcurementFieldSection, type Document } from "../../types/document";
import { DocumentList } from "./DocumentList";
import { useAuth } from "../../hooks/useAuth";
import { workflowService } from "../../services/workflowService";

type DropdownValuesMap = Record<string, { option_value: string; option_label: string }[]>;

interface ProcurementFormProps {
  fields: Record<string, string>;
  autoFilledKeys: Set<string>;
  onChange: (fields: Record<string, string>) => void;
  readOnly?: boolean;
  visibleKeys?: Set<string>;
  documents?: Document[];
  onDocumentAdded?: (doc: Document) => void;
  onDocumentDeleted?: (docId: number) => void;
  procurementMasterId?: number;
  showValidation?: boolean;
}

function FieldSection({
  section,
  fields,
  autoFilledKeys,
  onChange,
  readOnly,
  requiredKeys,
  showValidation,
  dropdownValues,
}: {
  section: ProcurementFieldSection;
  fields: Record<string, string>;
  autoFilledKeys: Set<string>;
  onChange: (key: string, value: string) => void;
  readOnly?: boolean;
  requiredKeys: Set<string>;
  showValidation?: boolean;
  dropdownValues: DropdownValuesMap;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
      {section.fields.map((fieldDef) => {
        const isAutoFilled = autoFilledKeys.has(fieldDef.key);
        const isRequired = requiredKeys.has(fieldDef.key);
        const value = fields[fieldDef.key] ?? "";
        const isEmpty = !value.trim();
        const showError = showValidation && isRequired && isEmpty && !readOnly;

        if (fieldDef.readOnly) {
          if (readOnly && value) {
            return (
              <div key={fieldDef.key}>
                <label className="mb-1 block text-xs font-medium text-gray-500">
                  {fieldDef.label}
                </label>
                <span className="inline-flex items-center rounded-md bg-gray-100 px-3 py-2 text-sm font-medium text-gray-800">
                  {value}
                </span>
              </div>
            );
          }
          if (!value) {
            return (
              <div key={fieldDef.key}>
                <label className="mb-1 block text-xs font-medium text-gray-500">
                  {fieldDef.label}
                </label>
                <span className="inline-flex items-center rounded-md bg-gray-50 px-3 py-2 text-xs italic text-gray-400">
                  Auto-generated
                </span>
              </div>
            );
          }
        }

        if (fieldDef.type === "boolean") {
          return (
            <label key={fieldDef.key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={value === "true"}
                disabled={readOnly}
                onChange={(e) =>
                  onChange(fieldDef.key, e.target.checked ? "true" : "false")
                }
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className={`${isAutoFilled ? "text-blue-700" : "text-gray-700"}`}>
                {fieldDef.label}
                {isRequired && <span className="text-red-500 ml-0.5">*</span>}
              </span>
              {isAutoFilled && (
                <span className="text-[10px] text-blue-500 bg-blue-50 px-1 rounded">auto</span>
              )}
            </label>
          );
        }

        if (fieldDef.type === "dropdown") {
          const options = dropdownValues[fieldDef.key] || [];
          return (
            <div key={fieldDef.key}>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                {fieldDef.label}
                {isRequired && <span className="text-red-500 ml-0.5">*</span>}
                {isAutoFilled && (
                  <span className="ml-1 text-[10px] text-blue-500 bg-blue-50 px-1 rounded">
                    auto-filled
                  </span>
                )}
              </label>
              <select
                value={value}
                disabled={readOnly}
                onChange={(e) => onChange(fieldDef.key, e.target.value)}
                className={`w-full rounded-md border px-3 py-2 text-sm text-gray-900 ${
                  showError
                    ? "border-red-300 bg-red-50/30"
                    : isAutoFilled
                      ? "border-blue-200 bg-blue-50/30"
                      : "border-gray-300 bg-white"
                } focus:border-blue-500 focus:outline-none`}
              >
                <option value="">-- Select --</option>
                {options.map((opt) => (
                  <option key={opt.option_value} value={opt.option_value}>
                    {opt.option_label}
                  </option>
                ))}
              </select>
              {showError && (
                <p className="mt-0.5 text-xs text-red-500">This field is required</p>
              )}
            </div>
          );
        }

        if (fieldDef.type === "textarea") {
          return (
            <div key={fieldDef.key} className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-medium text-gray-500">
                {fieldDef.label}
                {isRequired && <span className="text-red-500 ml-0.5">*</span>}
                {isAutoFilled && (
                  <span className="ml-1 text-[10px] text-blue-500 bg-blue-50 px-1 rounded">
                    auto-filled
                  </span>
                )}
              </label>
              <textarea
                value={value}
                readOnly={readOnly}
                rows={2}
                onChange={(e) => onChange(fieldDef.key, e.target.value)}
                className={`w-full rounded-md border px-3 py-2 text-sm text-gray-900 ${
                  showError
                    ? "border-red-300 bg-red-50/30"
                    : isAutoFilled
                      ? "border-blue-200 bg-blue-50/30"
                      : "border-gray-300 bg-white"
                } focus:border-blue-500 focus:outline-none`}
              />
              {showError && (
                <p className="mt-0.5 text-xs text-red-500">This field is required</p>
              )}
            </div>
          );
        }

        return (
          <div key={fieldDef.key}>
            <label className="mb-1 block text-xs font-medium text-gray-500">
              {fieldDef.label}
              {isRequired && <span className="text-red-500 ml-0.5">*</span>}
              {isAutoFilled && (
                <span className="ml-1 text-[10px] text-blue-500 bg-blue-50 px-1 rounded">
                  auto-filled
                </span>
              )}
            </label>
            <input
              type={fieldDef.type === "number" ? "number" : fieldDef.type === "date" ? "date" : "text"}
              value={value}
              readOnly={readOnly || fieldDef.readOnly}
              onChange={(e) => onChange(fieldDef.key, e.target.value)}
              className={`w-full rounded-md border px-3 py-2 text-sm text-gray-900 ${
                showError
                  ? "border-red-300 bg-red-50/30"
                  : isAutoFilled
                    ? "border-blue-200 bg-blue-50/30"
                    : fieldDef.readOnly
                      ? "border-gray-200 bg-gray-50 text-gray-500"
                      : "border-gray-300 bg-white"
              } focus:border-blue-500 focus:outline-none`}
            />
            {showError && (
              <p className="mt-0.5 text-xs text-red-500">This field is required</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function FormAutoFill({
  fields,
  autoFilledKeys,
  onChange,
  readOnly,
  visibleKeys,
  documents = [],
  onDocumentAdded,
  onDocumentDeleted,
  procurementMasterId,
  showValidation,
}: ProcurementFormProps) {
  const { user } = useAuth();
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const [requiredKeys, setRequiredKeys] = useState<Set<string>>(new Set());
  const [dropdownValues, setDropdownValues] = useState<DropdownValuesMap>({});

  // Load required field config for current user's roles (multi-role)
  useEffect(() => {
    if (user) {
      workflowService
        .getFormFieldConfig()
        .then((configs) => {
          const userRoles = user.roles?.length ? user.roles : [user.role];
          const reqKeys = new Set(
            configs
              .filter((c) => userRoles.includes(c.role) && c.is_required)
              .map((c) => c.field_key)
          );
          setRequiredKeys(reqKeys);
        })
        .catch(() => {});
    }
  }, [user]);

  // Load dropdown values for standard fields
  useEffect(() => {
    workflowService
      .getFieldDropdownValues()
      .then((data) => {
        const mapped: DropdownValuesMap = {};
        for (const [key, values] of Object.entries(data)) {
          mapped[key] = values.map((v) => ({
            option_value: v.option_value,
            option_label: v.option_label,
          }));
        }
        setDropdownValues(mapped);
      })
      .catch(() => {});
  }, []);

  const handleChange = (key: string, value: string) => {
    onChange({ ...fields, [key]: value });
  };

  // Filter sections by visible keys when provided
  const filteredSections = visibleKeys
    ? PROCUREMENT_FORM_SECTIONS.map((s) => ({
        ...s,
        fields: s.fields.filter((f) => visibleKeys.has(f.key)),
      })).filter((s) => s.fields.length > 0)
    : PROCUREMENT_FORM_SECTIONS;

  const totalSections = filteredSections.length;
  const currentSection = filteredSections[activeSectionIndex] ?? filteredSections[0];
  const filledCount = currentSection?.fields.filter((f) => fields[f.key]?.trim()).length ?? 0;

  const showDocuments = activeSectionIndex === 0 && !visibleKeys && (documents.length > 0 || onDocumentAdded);

  return (
    <div className="space-y-0">
      {/* Wizard header */}
      <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 rounded-t-lg px-3 py-2">
        <button
          type="button"
          onClick={() => setActiveSectionIndex((i) => Math.max(0, i - 1))}
          disabled={activeSectionIndex === 0}
          className="flex-shrink-0 flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Previous</span>
        </button>

        <div className="text-center min-w-0 px-2">
          <h3 className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
            {currentSection.title}
          </h3>
          <p className="text-[10px] sm:text-xs text-gray-400">
            {activeSectionIndex + 1} of {totalSections} &middot; {filledCount}/{currentSection.fields.length} filled
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveSectionIndex((i) => Math.min(totalSections - 1, i + 1))}
          disabled={activeSectionIndex === totalSections - 1}
          className="flex-shrink-0 flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Section dots */}
      <div className="flex justify-center flex-wrap gap-1 py-2 bg-white border-b border-gray-100">
        {filteredSections.map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setActiveSectionIndex(idx)}
            className={`h-2 w-2 rounded-full transition-colors ${
              idx === activeSectionIndex
                ? "bg-blue-600"
                : "bg-gray-300 hover:bg-gray-400"
            }`}
            title={filteredSections[idx].title}
          />
        ))}
      </div>

      {/* Active section fields */}
      <div className="border border-gray-200 border-t-0 rounded-b-lg">
        <FieldSection
          section={currentSection}
          fields={fields}
          autoFilledKeys={autoFilledKeys}
          onChange={handleChange}
          readOnly={readOnly}
          requiredKeys={requiredKeys}
          showValidation={showValidation}
          dropdownValues={dropdownValues}
        />

        {showDocuments && (
          <div className="border-t border-gray-200 p-4">
            <DocumentList
              documents={documents}
              onDocumentAdded={onDocumentAdded}
              onDocumentDeleted={onDocumentDeleted}
              procurementMasterId={procurementMasterId}
              readOnly={readOnly}
            />
          </div>
        )}
      </div>
    </div>
  );
}
