export interface Document {
  id: number;
  workflow_id: number | null;
  procurement_master_id: number | null;
  task_id: number | null;
  file_name: string;
  file_url: string;
  file_size: number | null;
  file_type: string | null;
  document_type: string | null;
  uploaded_by: number;
  is_active: boolean;
  created_at: string;
}

export interface DocumentExtractResult {
  fields: Record<string, unknown>;
  raw_text: string;
}

export interface ProcurementFieldsResult {
  mapped_fields: Record<string, string>;
  unmapped_fields: Record<string, string>;
  raw_text: string;
}

// Procurement form field definition
export interface ProcurementFieldDef {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "boolean" | "textarea" | "dropdown";
  readOnly?: boolean;
}

// Grouped field sections for the procurement form
export interface ProcurementFieldSection {
  title: string;
  fields: ProcurementFieldDef[];
}

export const PROCUREMENT_FORM_SECTIONS: ProcurementFieldSection[] = [
  {
    title: "Request Info",
    fields: [
      { key: "request_id", label: "Request ID", type: "text", readOnly: true },
      { key: "sub_request_id", label: "Sub Request ID", type: "text", readOnly: true },
      { key: "title", label: "Title", type: "text" },
      { key: "description_of_request", label: "Description", type: "textarea" },
      { key: "category", label: "Category", type: "text" },
      { key: "status", label: "Status", type: "text" },
      { key: "priority", label: "Priority", type: "dropdown" },
      { key: "assigned_to", label: "Assigned To", type: "text" },
      { key: "requestor", label: "Requestor", type: "text" },
      { key: "request_start_date", label: "Request Start Date", type: "date" },
      { key: "due_date", label: "Due Date", type: "date" },
      { key: "follow_up_date", label: "Follow-up Date", type: "date" },
      { key: "triage_date", label: "Triage Date", type: "date" },
      { key: "intake_notes", label: "Intake Notes", type: "textarea" },
      { key: "notes_action_items", label: "Notes / Action Items", type: "textarea" },
    ],
  },
  {
    title: "Vendor Info",
    fields: [
      { key: "vendor_name", label: "Vendor Name", type: "text" },
      { key: "vendor_number", label: "Vendor Number", type: "number" },
      { key: "vendor_ar_contact_info", label: "Vendor AR Contact Info", type: "textarea" },
      { key: "supplier_contact_information", label: "Supplier Contact Info", type: "textarea" },
      { key: "onboarding_required", label: "Onboarding Required", type: "boolean" },
    ],
  },
  {
    title: "Product / Service",
    fields: [
      { key: "product_line", label: "Product Line", type: "text" },
      { key: "type_of_product", label: "Type of Product", type: "text" },
      { key: "domain", label: "Domain", type: "text" },
      { key: "purchase_type", label: "Purchase Type", type: "dropdown" },
      { key: "quote_or_proposal", label: "Quote / Proposal", type: "text" },
    ],
  },
  {
    title: "Organization",
    fields: [
      { key: "dept_paying", label: "Dept Paying", type: "text" },
      { key: "department", label: "Department", type: "text" },
      { key: "business_accountability", label: "Business Accountability", type: "text" },
      { key: "executive_accountability", label: "Executive Accountability", type: "text" },
      { key: "it_lead", label: "IT Lead", type: "text" },
      { key: "tier_class", label: "Tier / Class", type: "dropdown" },
      { key: "appl_year", label: "Applicable Year", type: "text" },
      { key: "applicable_month", label: "Applicable Month", type: "text" },
      { key: "funding_information", label: "Funding Information", type: "textarea" },
    ],
  },
  {
    title: "Contract Terms",
    fields: [
      { key: "term_start_date", label: "Term Start Date", type: "date" },
      { key: "term_end_date", label: "Term End Date", type: "date" },
      { key: "multi_year", label: "Multi-Year", type: "boolean" },
      { key: "year_x_of_x", label: "Year X of X", type: "text" },
      { key: "notification_days", label: "Notification Days", type: "number" },
      { key: "autorenwal", label: "Auto-Renewal", type: "boolean" },
      { key: "termination_rights", label: "Termination Rights", type: "textarea" },
      { key: "lease_agreement", label: "Lease Agreement", type: "boolean" },
      { key: "master_terms", label: "Master Terms", type: "textarea" },
      { key: "governing_law", label: "Governing Law", type: "text" },
      { key: "data_residency", label: "Data Residency", type: "text" },
    ],
  },
  {
    title: "Deal / Spend",
    fields: [
      { key: "deal_spend", label: "Deal Spend", type: "number" },
      { key: "currency", label: "Currency", type: "dropdown" },
      { key: "monthly_or_qtrly_amt", label: "Monthly / Quarterly Amount", type: "number" },
      { key: "monthly_amortizations", label: "Monthly Amortizations", type: "number" },
      { key: "percentage_increase_from_prior_yr", label: "% Increase from Prior Year", type: "number" },
      { key: "percentage_increase_annually", label: "% Increase Annually", type: "number" },
      { key: "over_300k", label: "Over $300K", type: "boolean" },
      { key: "over_500k_commitments", label: "Over $500K Commitments", type: "textarea" },
      { key: "budget_2025", label: "Budget 2025", type: "number" },
      { key: "budget_2026", label: "Budget 2026", type: "number" },
      { key: "budget_2027", label: "Budget 2027", type: "number" },
      { key: "in_procurement_plan", label: "In Procurement Plan", type: "dropdown" },
      { key: "capex_opex", label: "CapEx / OpEx", type: "dropdown" },
      { key: "afe_number", label: "AFE Number", type: "text" },
    ],
  },
  {
    title: "SAP / Ariba",
    fields: [
      { key: "sap_process", label: "SAP Process", type: "dropdown" },
      { key: "sap_approver", label: "SAP Approver", type: "text" },
      { key: "ariba_enabled", label: "Ariba Enabled", type: "dropdown" },
      { key: "ariba_number", label: "Ariba Number", type: "text" },
      { key: "purchase_order_number", label: "Purchase Order Number", type: "text" },
      { key: "ola_number", label: "OLA Number", type: "text" },
      { key: "cost_center", label: "Cost Center", type: "dropdown" },
      { key: "wbs", label: "WBS", type: "text" },
      { key: "company_code", label: "Company Code", type: "dropdown" },
      { key: "gl_or_app_category", label: "GL / App Category", type: "dropdown" },
      { key: "material_group", label: "Material Group", type: "dropdown" },
      { key: "po_purchasing_group", label: "PO Purchasing Group", type: "dropdown" },
      { key: "purchasing_org", label: "Purchasing Org", type: "dropdown" },
      { key: "ssj_required", label: "SSJ Required", type: "dropdown" },
      { key: "pr_po_ola_notes", label: "PR/PO/OLA Notes", type: "textarea" },
    ],
  },
  {
    title: "Icertis",
    fields: [
      { key: "icertis_number", label: "Icertis Number", type: "text" },
      { key: "icertis_department", label: "Icertis Department", type: "dropdown" },
      { key: "icertis_contract_type", label: "Icertis Contract Type", type: "text" },
      { key: "icertis_purchasing_group", label: "Icertis Purchasing Group", type: "dropdown" },
    ],
  },
  {
    title: "Invoice / Payment",
    fields: [
      { key: "payment_frequency", label: "Payment Frequency", type: "dropdown" },
      { key: "invoice_number", label: "Invoice Number", type: "text" },
      { key: "invoice_amount", label: "Invoice Amount", type: "number" },
      { key: "anticipated_invoice_date", label: "Anticipated Invoice Date", type: "date" },
      { key: "inv_payment_date", label: "Payment Date", type: "date" },
      { key: "invoicing_notes", label: "Invoicing Notes", type: "textarea" },
      { key: "accrual_into_next_year", label: "Accrual into Next Year", type: "dropdown" },
      { key: "amount_to_accrual", label: "Amount to Accrual", type: "number" },
      { key: "tax_included", label: "Tax Included", type: "boolean" },
      { key: "tax_amount", label: "Tax Amount", type: "number" },
      { key: "tax_percent", label: "Tax %", type: "number" },
      { key: "tax_treatment", label: "Tax Treatment", type: "text" },
    ],
  },
  {
    title: "Governance & Risk",
    fields: [
      { key: "governance_notes", label: "Governance Notes", type: "textarea" },
      { key: "contract_review_requested", label: "Contract Review Requested", type: "boolean" },
      { key: "contract_team_notes", label: "Contract Team Notes", type: "textarea" },
    ],
  },
];
