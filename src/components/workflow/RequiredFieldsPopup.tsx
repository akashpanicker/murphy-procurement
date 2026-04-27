import { useEffect, useState } from "react";
import { SlidePanel } from "../common/SlidePanel";
import { useAuth } from "../../hooks/useAuth";
import { workflowService } from "../../services/workflowService";
import type { FormFieldConfig } from "../../types/workflow";
import { PROCUREMENT_FORM_SECTIONS } from "../../types/document";

interface RequiredFieldsPopupProps {
  isOpen: boolean;
  onClose: () => void;
  fields: Record<string, string>;
  onChange: (fields: Record<string, string>) => void;
  onSave: () => Promise<void>;
}

type DropdownValuesMap = Record<string, { option_value: string; option_label: string }[]>;

export function RequiredFieldsPopup({
  isOpen,
  onClose,
  fields,
  onChange,
  onSave,
}: RequiredFieldsPopupProps) {
  const { user } = useAuth();
  const [configs, setConfigs] = useState<FormFieldConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dropdownValues, setDropdownValues] = useState<DropdownValuesMap>({});

  const userRoles = user?.roles?.length ? user.roles : user?.role ? [user.role] : [];

  useEffect(() => {
    if (isOpen && user) {
      setLoading(true);
      workflowService
        .getFormFieldConfig()
        .then((data) => {
          const roleConfigs = data.filter((c) => userRoles.includes(c.role) && c.is_required);
          // Deduplicate by field_key — multi-role users may see same field from multiple roles
          const seen = new Set<string>();
          setConfigs(roleConfigs.filter((c) => {
            if (seen.has(c.field_key)) return false;
            seen.add(c.field_key);
            return true;
          }));
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (isOpen) {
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
    }
  }, [isOpen]);

  const handleChange = (key: string, value: string) => {
    onChange({ ...fields, [key]: value });
  };

  const [showValidation, setShowValidation] = useState(false);

  const handleSave = async () => {
    setShowValidation(true);
    if (missingCount > 0) return;
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  };

  // Get the field definition for label/type
  const getFieldDef = (key: string) => {
    for (const section of PROCUREMENT_FORM_SECTIONS) {
      const field = section.fields.find((f) => f.key === key);
      if (field) return field;
    }
    return null;
  };

  // Group by section
  const grouped = new Map<string, FormFieldConfig[]>();
  for (const cfg of configs) {
    if (!grouped.has(cfg.section_name)) {
      grouped.set(cfg.section_name, []);
    }
    grouped.get(cfg.section_name)!.push(cfg);
  }

  // Check all required fields are filled
  const missingCount = configs.filter(
    (c) => !fields[c.field_key]?.trim()
  ).length;

  return (
    <SlidePanel
      isOpen={isOpen}
      onClose={onClose}
      title={`Required Fields (${userRoles.join(", ") || ""})`}
      width="md"
      footer={
        <div className="flex items-center justify-between">
          <span className={`text-xs ${showValidation && missingCount > 0 ? "text-red-600 font-medium" : "text-gray-500"}`}>
            {missingCount > 0
              ? showValidation
                ? `Please fill all ${missingCount} required field(s).`
                : `${missingCount} field(s) still empty`
              : "All required fields filled"}
          </span>
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Applying..." : "Done"}
            </button>
            <button
              onClick={onClose}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </div>
      }
    >
      {loading ? (
        <p className="text-sm text-gray-500 py-8 text-center">Loading...</p>
      ) : configs.length === 0 ? (
        <p className="text-sm text-gray-400 py-8 text-center italic">
          No required fields configured for your role.
        </p>
      ) : (
        <div className="space-y-4">
          {Array.from(grouped.entries()).map(([section, sectionConfigs]) => (
            <div key={section}>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                {section}
              </h3>
              <div className="space-y-3">
                {sectionConfigs.map((cfg) => {
                  const fieldDef = getFieldDef(cfg.field_key);
                  const label = fieldDef?.label || cfg.field_key;
                  const value = fields[cfg.field_key] ?? "";
                  const isEmpty = !value.trim();

                  if (fieldDef?.type === "boolean") {
                    return (
                      <label key={cfg.field_key} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={value === "true"}
                          onChange={(e) =>
                            handleChange(cfg.field_key, e.target.checked ? "true" : "false")
                          }
                          className="h-4 w-4 rounded border-gray-300 text-blue-600"
                        />
                        <span className="text-sm text-gray-700">
                          {label} <span className="text-red-500">*</span>
                        </span>
                      </label>
                    );
                  }

                  if (fieldDef?.type === "dropdown") {
                    const options = dropdownValues[cfg.field_key] || [];
                    return (
                      <div key={cfg.field_key}>
                        <label className="mb-1 block text-xs font-medium text-gray-600">
                          {label} <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={value}
                          onChange={(e) => handleChange(cfg.field_key, e.target.value)}
                          className={`w-full rounded-md border px-3 py-2 text-sm text-gray-900 ${
                            isEmpty ? "border-red-300 bg-red-50/30" : "border-gray-300 bg-white"
                          } focus:border-blue-500 focus:outline-none`}
                        >
                          <option value="">-- Select --</option>
                          {options.map((opt) => (
                            <option key={opt.option_value} value={opt.option_value}>
                              {opt.option_label}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  }

                  if (fieldDef?.type === "textarea") {
                    return (
                      <div key={cfg.field_key}>
                        <label className="mb-1 block text-xs font-medium text-gray-600">
                          {label} <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          value={value}
                          onChange={(e) => handleChange(cfg.field_key, e.target.value)}
                          rows={2}
                          className={`w-full rounded-md border px-3 py-2 text-sm ${
                            isEmpty ? "border-red-300 bg-red-50/30" : "border-gray-300"
                          } focus:border-blue-500 focus:outline-none`}
                        />
                      </div>
                    );
                  }

                  return (
                    <div key={cfg.field_key}>
                      <label className="mb-1 block text-xs font-medium text-gray-600">
                        {label} <span className="text-red-500">*</span>
                      </label>
                      <input
                        type={
                          fieldDef?.type === "number"
                            ? "number"
                            : fieldDef?.type === "date"
                              ? "date"
                              : "text"
                        }
                        value={value}
                        onChange={(e) => handleChange(cfg.field_key, e.target.value)}
                        className={`w-full rounded-md border px-3 py-2 text-sm ${
                          isEmpty ? "border-red-300 bg-red-50/30" : "border-gray-300"
                        } focus:border-blue-500 focus:outline-none`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </SlidePanel>
  );
}
