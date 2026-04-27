export enum WorkflowStatus {
  DRAFT = "DRAFT",
  PUBLISHED = "PUBLISHED",
  CLOSED = "CLOSED",
}

export enum TaskStatus {
  DEPENDENT = "Dependent",
  OPEN = "Open",
  IN_PROGRESS = "In Progress",
  COMPLETED = "Completed",
  PENDING_APPROVAL = "Pending Approval",
}

export enum TaskType {
  AUTONOMOUS = "Autonomous",
  APPROVAL = "Approval",
  EXTERNAL = "External",
}

export interface Category {
  id: number;
  name: string;
  workflow_id: number;
  owner_id: number | null;
  sort_order: number;
}

export interface Task {
  id: number;
  name: string;
  task_code: string | null;
  status: TaskStatus;
  type: TaskType;
  category_id: number;
  workflow_id: number;
  owner_id: number | null;
  approver_id: number | null;
  owner_name: string | null;
  approver_name: string | null;
  dependent_ids: number[] | null;
  due_date: string | null;
  comment: string | null;
  attachment_required: boolean;
  created_at: string;
}

export interface Workflow {
  id: number;
  name: string;
  status: WorkflowStatus;
  owner_id: number;
  owner_name: string | null;
  start_date: string | null;
  end_date: string | null;
  is_archive: boolean;
  created_at: string;
  categories: Category[];
  tasks: Task[];
}

export interface WorkflowListItem {
  id: number;
  name: string;
  status: WorkflowStatus;
  owner_id: number;
  start_date: string | null;
  end_date: string | null;
  is_archive: boolean;
  created_at: string;
  current_step?: string | null;
  current_owner?: string | null;
  days_pending?: number | null;
  due_date?: string | null;
  flowagent_workflow_id?: number | null;
}

export interface RequestComment {
  id: number;
  workflow_id: number;
  user_id: number;
  user_name: string;
  comment: string;
  visible_to: string | null;
  created_at: string;
}

export interface WorkflowTemplateStep {
  id: number;
  template_name: string;
  category_name: string;
  category_sort_order: number;
  task_code: string | null;
  task_sort_order: number;
  task_name: string;
  task_type: string;
  assignee_role: string | null;
  approver_role: string | null;
  owner_id: number | null;
  owner_name: string | null;
  depends_on_category_order: number | null;
  depends_on_task_codes: string | null;
  duration_days: number;
  is_active: boolean;
  config_id?: number | null;
}

export interface FormFieldConfig {
  id: number;
  role: string;
  field_key: string;
  section_name: string;
  is_required: boolean;
  is_visible: boolean;
  sort_order: number;
  is_active: boolean;
  field_definition_id?: number | null;
}

export interface WorkflowConfig {
  id: number;
  name: string;
  description: string | null;
  is_default: boolean;
  is_active: boolean;
  step_count: number;
  flowagent_blueprint_id: number | null;
}

export interface CustomFieldDefinition {
  id: number;
  field_key: string;
  field_label: string;
  field_type: string;
  section_name: string;
  sort_order: number;
  is_active: boolean;
  dropdown_options: DropdownOption[];
}

export interface DropdownOption {
  id: number;
  field_definition_id: number;
  option_value: string;
  option_label: string;
  sort_order: number;
  is_active: boolean;
}

export interface FlowagentTemplate {
  id: number;
  workflow_name: string;
  is_active: boolean;
  is_archive: boolean | null;
  template_status: string;
  categories: FlowagentTemplateCategory[];
}

export interface FlowagentTemplateCategory {
  category_id: number;
  category_name: string;
  is_active: boolean;
  tasks: FlowagentTemplateTask[];
}

export interface FlowagentTemplateTask {
  task_id: number;
  task_name: string;
  task_type: string;
  task_status: string;
  task_description?: string;
  task_owner_id: number | null;
  category_id: number;
  dependent_ids: number[];
  is_active: boolean;
}

export interface BlueprintTaskConfig {
  id?: number;
  fa_task_id: number;
  fa_category_id: number;
  task_name: string;
  category_name: string;
  owner_id: number | null;
  owner_name?: string | null;
  duration_days: number;
  is_active: boolean;
  dependent_fa_task_ids?: number[] | null;
}
