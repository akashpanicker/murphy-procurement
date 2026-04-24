import {
  PROCUREMENT_FORM_SECTIONS,
  type ProcurementFieldDef,
} from "../../types/document";

interface FormReadOnlyViewProps {
  fields: Record<string, string>;
  visibleKeys?: Set<string>;
}

function formatValue(field: ProcurementFieldDef, value: string): string {
  if (field.type === "boolean") {
    return value.toLowerCase() === "true" || value === "1" ? "Yes" : "No";
  }
  if (field.type === "date" && value) {
    try {
      return new Date(value).toLocaleDateString();
    } catch {
      return value;
    }
  }
  return value;
}

export function FormReadOnlyView({ fields, visibleKeys }: FormReadOnlyViewProps) {
  return (
    <div className="space-y-6">
      {PROCUREMENT_FORM_SECTIONS.map((section) => {
        const filledFields = section.fields.filter((f) => {
          if (visibleKeys && !visibleKeys.has(f.key)) return false;
          const val = fields[f.key];
          return val != null && val.trim() !== "";
        });

        if (filledFields.length === 0) return null;

        return (
          <div key={section.title}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 border-b border-gray-200 pb-1.5 mb-3">
              {section.title}
            </h3>
            <div className="grid grid-cols-2 gap-x-6 gap-y-3">
              {filledFields.map((field) => (
                <div
                  key={field.key}
                  className={field.type === "textarea" ? "col-span-2" : ""}
                >
                  <p className="text-xs font-semibold uppercase text-gray-500 mb-0.5">
                    {field.label}
                  </p>
                  <p className="text-sm text-gray-900 whitespace-pre-wrap">
                    {formatValue(field, fields[field.key])}
                  </p>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
