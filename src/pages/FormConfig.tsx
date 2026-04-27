import { useCallback, useEffect, useState } from "react";
import { FileSliders, Plus, Settings, Trash2 } from "lucide-react";
import { workflowService } from "../services/workflowService";
import type { FormFieldConfig, CustomFieldDefinition } from "../types/workflow";
import { PROCUREMENT_FORM_SECTIONS } from "../types/document";
import { SlidePanel } from "../components/common/SlidePanel";
import { useAuth } from "../hooks/useAuth";
import { usePageTitle } from "../hooks/usePageTitle";

export function FormConfig() {
  const { availableRoles, getRoleLabel } = useAuth();
  usePageTitle("Form Config");
  const [configs, setConfigs] = useState<FormFieldConfig[]>([]);
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeRole, setActiveRole] = useState<string>("REQUESTER");
  const [saving, setSaving] = useState<string | null>(null);

  // Custom field creation panel
  const [showCreatePanel, setShowCreatePanel] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState("textbox");
  const [newFieldSection, setNewFieldSection] = useState("Custom Fields");
  const [newDropdownOptions, setNewDropdownOptions] = useState<{ value: string; label: string }[]>([]);
  const [creatingField, setCreatingField] = useState(false);

  // Dropdown management panel
  const [editingDropdownField, setEditingDropdownField] = useState<string | null>(null);
  const [editingDropdownLabel, setEditingDropdownLabel] = useState("");
  const [dropdownOptions, setDropdownOptions] = useState<{ id?: number; option_value: string; option_label: string; sort_order: number; isNew?: boolean; isDeleted?: boolean }[]>([]);
  const [savingDropdown, setSavingDropdown] = useState(false);

  // All available field keys from form sections
  const allFields = [
    ...PROCUREMENT_FORM_SECTIONS.flatMap((section) =>
      section.fields.map((f) => ({
        key: f.key,
        label: f.label,
        section: section.title,
        fieldType: f.type,
      }))
    ),
    // Include active custom fields
    ...customFields
      .filter((cf) => cf.is_active)
      .map((cf) => ({
        key: cf.field_key,
        label: `${cf.field_label} (custom)`,
        section: cf.section_name,
        fieldType: cf.field_type,
      })),
  ];

  const fetchConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const [configData, customFieldData] = await Promise.all([
        workflowService.getFormFieldConfig(),
        workflowService.getCustomFieldDefinitions().catch(() => []),
      ]);
      setConfigs(configData);
      setCustomFields(customFieldData);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfigs();
  }, [fetchConfigs]);

  const roleConfigs = configs.filter((c) => c.role === activeRole);
  const configuredKeys = new Set(roleConfigs.map((c) => c.field_key));
  const unconfiguredFields = allFields.filter((f) => !configuredKeys.has(f.key));

  const handleToggleRequired = async (fieldKey: string, sectionName: string) => {
    const existing = roleConfigs.find((c) => c.field_key === fieldKey);
    setSaving(fieldKey);
    try {
      if (existing) {
        await workflowService.upsertFormFieldConfig({
          ...existing,
          is_required: !existing.is_required,
        });
      } else {
        await workflowService.upsertFormFieldConfig({
          role: activeRole,
          field_key: fieldKey,
          section_name: sectionName,
          is_required: true,
          is_visible: true,
          sort_order: roleConfigs.length,
        });
      }
      fetchConfigs();
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setSaving(null);
    }
  };

  const handleRemove = async (id: number) => {
    try {
      await workflowService.deleteFormFieldConfig(id);
      fetchConfigs();
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const handleAddField = async (fieldKey: string, sectionName: string) => {
    setSaving(fieldKey);
    try {
      await workflowService.upsertFormFieldConfig({
        role: activeRole,
        field_key: fieldKey,
        section_name: sectionName,
        is_required: true,
        is_visible: true,
        sort_order: roleConfigs.length,
      });
      fetchConfigs();
    } catch (err) {
      console.error("Add failed:", err);
    } finally {
      setSaving(null);
    }
  };

  const handleCreateCustomField = async () => {
    if (!newFieldLabel.trim() || !newFieldSection.trim()) return;
    setCreatingField(true);
    try {
      const fieldKey = `custom_${newFieldLabel.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "")}`;
      await workflowService.createCustomFieldDefinition({
        field_key: fieldKey,
        field_label: newFieldLabel,
        field_type: newFieldType,
        section_name: newFieldSection.trim() || "Custom Fields",
        dropdown_options: newFieldType === "dropdown"
          ? newDropdownOptions.map((o, i) => ({ option_value: o.value, option_label: o.label, sort_order: i }))
          : undefined,
      });
      setShowCreatePanel(false);
      setNewFieldLabel("");
      setNewFieldType("textbox");
      setNewFieldSection("Custom Fields");
      setNewDropdownOptions([]);
      fetchConfigs();
    } catch (err) {
      console.error("Create failed:", err);
    } finally {
      setCreatingField(false);
    }
  };

  const handleOpenDropdownManager = async (fieldKey: string, fieldLabel: string) => {
    setEditingDropdownField(fieldKey);
    setEditingDropdownLabel(fieldLabel);
    try {
      const customField = customFields.find((cf) => cf.field_key === fieldKey);
      if (customField) {
        // Custom field: load options from already-fetched customFields state
        const opts = (customField.dropdown_options || []).map((o) => ({
          id: o.id,
          option_value: o.option_value,
          option_label: o.option_label,
          sort_order: o.sort_order,
        }));
        setDropdownOptions(opts);
      } else {
        // Standard field: fetch from field-dropdowns API
        const allDropdowns = await workflowService.getFieldDropdownValues();
        const opts = (allDropdowns[fieldKey] || []).map((o) => ({
          id: o.id,
          option_value: o.option_value,
          option_label: o.option_label,
          sort_order: o.sort_order,
        }));
        setDropdownOptions(opts);
      }
    } catch {
      setDropdownOptions([]);
    }
  };

  const handleSaveDropdownOptions = async () => {
    if (!editingDropdownField) return;
    setSavingDropdown(true);
    try {
      const customField = customFields.find((cf) => cf.field_key === editingDropdownField);
      if (customField) {
        // Custom field: use custom dropdown option APIs
        for (const opt of dropdownOptions) {
          if (opt.isDeleted && opt.id) {
            await workflowService.deleteDropdownOption(opt.id);
          } else if (opt.isNew && !opt.isDeleted) {
            await workflowService.addDropdownOption(customField.id, {
              option_value: opt.option_value,
              option_label: opt.option_label,
              sort_order: opt.sort_order,
            });
          } else if (opt.id && !opt.isDeleted && !opt.isNew) {
            await workflowService.updateDropdownOption(opt.id, {
              option_value: opt.option_value,
              option_label: opt.option_label,
              sort_order: opt.sort_order,
            });
          }
        }
        // Refresh to update customFields state with new options
        fetchConfigs();
      } else {
        // Standard field: existing logic
        for (const opt of dropdownOptions) {
          if (opt.isDeleted && opt.id) {
            await workflowService.deleteFieldDropdownValue(opt.id);
          } else if (opt.isNew && !opt.isDeleted) {
            await workflowService.createFieldDropdownValue({
              field_key: editingDropdownField,
              option_value: opt.option_value,
              option_label: opt.option_label,
              sort_order: opt.sort_order,
            });
          } else if (opt.id && !opt.isDeleted) {
            await workflowService.updateFieldDropdownValue(opt.id, {
              option_value: opt.option_value,
              option_label: opt.option_label,
              sort_order: opt.sort_order,
            });
          }
        }
      }
      setEditingDropdownField(null);
    } catch (err) {
      console.error("Save dropdown options failed:", err);
    } finally {
      setSavingDropdown(false);
    }
  };

  // Group configured fields by section
  const groupedBySection = new Map<string, Array<FormFieldConfig & { label: string }>>();
  for (const cfg of roleConfigs) {
    const fieldDef = allFields.find((f) => f.key === cfg.field_key);
    const label = fieldDef?.label || cfg.field_key;
    const section = cfg.section_name;
    if (!groupedBySection.has(section)) {
      groupedBySection.set(section, []);
    }
    groupedBySection.get(section)!.push({ ...cfg, label });
  }

  // Unique section names for dropdown
  const sectionNames = [...new Set([
    ...PROCUREMENT_FORM_SECTIONS.map((s) => s.title),
    "Custom Fields",
    ...customFields.map((cf) => cf.section_name),
  ])];

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      <div className="flex items-center justify-between mb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <FileSliders className="h-5 w-5 text-blue-600" />
          <h1 className="text-lg font-bold text-gray-900">Form Configuration</h1>
        </div>
        <button
          onClick={() => setShowCreatePanel(true)}
          className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Create Custom Field
        </button>
      </div>

      <p className="text-xs text-gray-500 mb-3 flex-shrink-0">
        Configure which form fields are required for each role. Required fields show with asterisks
        and are validated before submission.
      </p>

      {/* Role tabs */}
      <div className="flex gap-1 mb-3 flex-shrink-0 flex-wrap">
        {availableRoles.map((r) => (
          <button
            key={r.key}
            onClick={() => setActiveRole(r.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeRole === r.key
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 flex-1 min-h-0 overflow-auto">
        {/* Configured fields */}
        <div className="rounded-lg bg-white shadow-sm border border-gray-200 flex flex-col">
          <div className="border-b border-gray-200 px-4 py-2.5">
            <h2 className="text-sm font-semibold text-gray-900">
              Required Fields for {getRoleLabel(activeRole)}
            </h2>
            <p className="text-xs text-gray-500">{roleConfigs.length} fields configured</p>
          </div>
          <div className="overflow-auto flex-1 p-3">
            {loading ? (
              <p className="text-sm text-gray-500 p-4">Loading...</p>
            ) : roleConfigs.length === 0 ? (
              <p className="text-sm text-gray-400 p-4 italic">
                No fields configured. Add fields from the right panel.
              </p>
            ) : (
              <div className="space-y-3">
                {Array.from(groupedBySection.entries()).map(([section, fields]) => (
                  <div key={section}>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                      {section}
                    </p>
                    <div className="space-y-1">
                      {fields.map((cfg) => {
                        const fieldDef = allFields.find((af) => af.key === cfg.field_key);
                        return (
                          <div
                            key={cfg.id}
                            className="flex items-center justify-between rounded-md border border-gray-100 bg-gray-50 px-3 py-2"
                          >
                            <div className="flex items-center gap-2">
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cfg.is_required}
                                  onChange={() => handleToggleRequired(cfg.field_key, cfg.section_name)}
                                  disabled={saving === cfg.field_key}
                                  className="h-4 w-4 rounded border-gray-300 text-blue-600"
                                />
                                <span className="text-sm text-gray-700">{cfg.label}</span>
                              </label>
                              {fieldDef?.fieldType && (
                                <span className="text-[10px] text-gray-400">({fieldDef.fieldType})</span>
                              )}
                              {cfg.is_required && (
                                <span className="text-red-500 text-xs">*</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              {fieldDef?.fieldType === "dropdown" && (
                                <button
                                  onClick={() => handleOpenDropdownManager(cfg.field_key, fieldDef?.label || cfg.field_key)}
                                  className="rounded p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50"
                                  title="Manage dropdown options"
                                >
                                  <Settings className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => handleRemove(cfg.id)}
                                className="rounded p-1 text-red-400 hover:text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Available fields to add */}
        <div className="rounded-lg bg-white shadow-sm border border-gray-200 flex flex-col">
          <div className="border-b border-gray-200 px-4 py-2.5">
            <h2 className="text-sm font-semibold text-gray-900">Available Fields</h2>
            <p className="text-xs text-gray-500">{unconfiguredFields.length} fields available</p>
          </div>
          <div className="overflow-auto flex-1 p-3">
            {(() => {
              // Build unified section map: standard fields + custom fields merged by section
              const unifiedSections = new Map<string, { key: string; label: string; isCustom: boolean; fieldType?: string }[]>();
              for (const section of PROCUREMENT_FORM_SECTIONS) {
                const fields = section.fields
                  .filter((f) => !configuredKeys.has(f.key))
                  .map((f) => ({ key: f.key, label: f.label, isCustom: false, fieldType: f.type }));
                if (fields.length > 0) {
                  unifiedSections.set(section.title, fields);
                }
              }
              // Merge custom fields into their assigned sections
              for (const cf of customFields.filter((c) => c.is_active && !configuredKeys.has(c.field_key))) {
                const sectionKey = cf.section_name || "Custom Fields";
                const existing = unifiedSections.get(sectionKey) || [];
                existing.push({ key: cf.field_key, label: cf.field_label, isCustom: true, fieldType: cf.field_type });
                unifiedSections.set(sectionKey, existing);
              }

              return Array.from(unifiedSections.entries()).map(([section, fields]) => (
                <div key={section} className="mb-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                    {section}
                  </p>
                  <div className="space-y-1">
                    {fields.map((f) => (
                      <div
                        key={f.key}
                        className="flex items-center justify-between rounded-md border border-gray-100 px-3 py-1.5"
                      >
                        <div>
                          <span className="text-sm text-gray-600">{f.label}</span>
                          {f.fieldType && (
                            <span className="ml-1 text-[10px] text-gray-400">({f.fieldType})</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {f.fieldType === "dropdown" && (
                            <button
                              onClick={() => handleOpenDropdownManager(f.key, f.label)}
                              className="rounded p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50"
                              title="Manage dropdown options"
                            >
                              <Settings className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleAddField(f.key, section)}
                            disabled={saving === f.key}
                            className="rounded p-1 text-blue-600 hover:bg-blue-50"
                            title="Add as required"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>
      </div>

      {/* Manage Dropdown Options Panel */}
      <SlidePanel
        isOpen={!!editingDropdownField}
        onClose={() => setEditingDropdownField(null)}
        title={<><span className="text-gray-400 font-normal text-sm">Manage Options:</span>{" "}<span className="font-semibold text-gray-900">{editingDropdownLabel}</span></>}
        footer={
          <div className="flex gap-2">
            <button
              onClick={handleSaveDropdownOptions}
              disabled={savingDropdown}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {savingDropdown ? "Saving..." : "Save"}
            </button>
            <button
              onClick={() => setEditingDropdownField(null)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        }
      >
        <div className="space-y-2">
          {dropdownOptions.filter((o) => !o.isDeleted).map((opt, i) => (
            <div key={opt.id ?? `new-${i}`} className="flex gap-2 items-center">
              <input
                type="text"
                value={opt.option_value}
                onChange={(e) => {
                  const updated = [...dropdownOptions];
                  const idx = dropdownOptions.indexOf(opt);
                  updated[idx] = { ...opt, option_value: e.target.value };
                  setDropdownOptions(updated);
                }}
                placeholder="Value"
                className="flex-1 rounded border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
              />
              <input
                type="text"
                value={opt.option_label}
                onChange={(e) => {
                  const updated = [...dropdownOptions];
                  const idx = dropdownOptions.indexOf(opt);
                  updated[idx] = { ...opt, option_label: e.target.value };
                  setDropdownOptions(updated);
                }}
                placeholder="Label"
                className="flex-1 rounded border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
              />
              <button
                onClick={() => {
                  const updated = [...dropdownOptions];
                  const idx = dropdownOptions.indexOf(opt);
                  if (opt.isNew) {
                    updated.splice(idx, 1);
                  } else {
                    updated[idx] = { ...opt, isDeleted: true };
                  }
                  setDropdownOptions(updated);
                }}
                className="rounded p-1 text-red-400 hover:text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <button
            onClick={() =>
              setDropdownOptions([
                ...dropdownOptions,
                { option_value: "", option_label: "", sort_order: dropdownOptions.length, isNew: true },
              ])
            }
            className="mt-2 text-xs text-blue-600 hover:text-blue-800"
          >
            + Add Option
          </button>
        </div>
      </SlidePanel>

      {/* Create Custom Field Panel */}
      <SlidePanel
        isOpen={showCreatePanel}
        onClose={() => setShowCreatePanel(false)}
        title="Create Custom Field"
        footer={
          <div className="flex gap-2">
            <button
              onClick={handleCreateCustomField}
              disabled={creatingField || !newFieldLabel.trim() || !newFieldSection.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {creatingField ? "Creating..." : "Create"}
            </button>
            <button
              onClick={() => setShowCreatePanel(false)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Field Label</label>
            <input
              type="text"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder="e.g. Contract Reference Number"
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Field Type</label>
            <select
              value={newFieldType}
              onChange={(e) => setNewFieldType(e.target.value)}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value="textbox">Text Box</option>
              <option value="textarea">Text Area</option>
              <option value="number">Number</option>
              <option value="numeric">Numeric</option>
              <option value="dropdown">Dropdown</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Section</label>
            <select
              value={newFieldSection}
              onChange={(e) => setNewFieldSection(e.target.value)}
              className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value="">Select section...</option>
              {sectionNames.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Dropdown options */}
          {newFieldType === "dropdown" && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Dropdown Options
              </label>
              {newDropdownOptions.map((opt, i) => (
                <div key={i} className="flex gap-2 mb-1">
                  <input
                    type="text"
                    value={opt.label}
                    onChange={(e) => {
                      const updated = [...newDropdownOptions];
                      updated[i] = { value: e.target.value.toLowerCase().replace(/\s+/g, "_"), label: e.target.value };
                      setNewDropdownOptions(updated);
                    }}
                    placeholder="Option label"
                    className="flex-1 rounded border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-400 focus:outline-none"
                  />
                  <button
                    onClick={() => setNewDropdownOptions(newDropdownOptions.filter((_, idx) => idx !== i))}
                    className="rounded p-1 text-red-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                onClick={() => setNewDropdownOptions([...newDropdownOptions, { value: "", label: "" }])}
                className="mt-1 text-xs text-blue-600 hover:text-blue-800"
              >
                + Add Option
              </button>
            </div>
          )}
        </div>
      </SlidePanel>
    </div>
  );
}
