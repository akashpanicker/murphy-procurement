import api from "./api";
import {
  Task,
  Workflow,
  WorkflowListItem,
  RequestComment,
  WorkflowTemplateStep,
  FormFieldConfig,
  WorkflowConfig,
  CustomFieldDefinition,
  DropdownOption,
} from "../types/workflow";

export interface DashboardStats {
  total_requests: number;
  my_requests: number;
  due_today: number;
  due_this_week: number;
  open_items: number;
  active_workflows: number;
  total_users: number;
  pending_approvals: number;
  overdue_tasks: number;
  this_week_due: number;
}

export interface OpenItemsParams {
  search?: string;
  status?: string;
  workflow_id?: number;
  owner_id?: number;
  filter_type?: string;
  date_from?: string;
  date_to?: string;
  year?: number;
  month?: number;
  page?: number;
  per_page?: number;
}

export interface OpenItemsResponse {
  items: OpenItem[];
  total: number;
  page: number;
  per_page: number;
}

export interface OpenItem {
  id: number;
  name: string;
  status: string;
  type: string;
  workflow_id: number;
  workflow_name: string;
  category_name: string;
  owner_id: number | null;
  owner_name: string | null;
  approver_id: number | null;
  due_date: string | null;
  created_at: string;
  comment_count: number;
  has_unread_comments: boolean;
  total_tasks: number;
  completed_tasks: number;
}

export interface CommentsWithMeta {
  comments: RequestComment[];
  has_unread: boolean;
}

export const workflowService = {
  list: () => api.get<WorkflowListItem[]>("/workflows").then((r) => r.data),
  get: (id: number) => api.get<Workflow>(`/workflows/${id}`).then((r) => r.data),
  create: (data: { name: string; start_date?: string; end_date?: string }) =>
    api.post<Workflow>("/workflows", data).then((r) => r.data),
  update: (id: number, data: Partial<Workflow>) =>
    api.put<Workflow>(`/workflows/${id}`, data).then((r) => r.data),
  publish: (id: number) =>
    api.post<Workflow>(`/workflows/${id}/publish`).then((r) => r.data),
  archive: (id: number) =>
    api.post<Workflow>(`/workflows/${id}/archive`).then((r) => r.data),
  clone: (id: number) =>
    api.post<Workflow>(`/workflows/${id}/clone`).then((r) => r.data),
  submitRequest: (fields: Record<string, string | number[]>) =>
    api.post<Workflow>("/workflows/submit-request", fields).then((r) => r.data),
  getDashboardStats: () =>
    api.get<DashboardStats>("/workflows/dashboard-stats").then((r) => r.data),
  getOpenItems: (params?: OpenItemsParams) =>
    api.get<OpenItemsResponse>("/tasks/open-items", { params }).then((r) => r.data),
  updateTask: (id: number, data: Partial<Task>) =>
    api.put<Task>(`/tasks/${id}`, data).then((r) => r.data),
  completeTask: (id: number) =>
    api.post<Task>(`/tasks/${id}/complete`).then((r) => r.data),
  submitForApproval: (id: number) =>
    api.post<Task>(`/tasks/${id}/submit-for-approval`).then((r) => r.data),
  approveTask: (id: number, approved: boolean) =>
    api.post<Task>(`/tasks/${id}/approve`, { approved }).then((r) => r.data),
  getProcurementMasterId: (workflowId: number) =>
    api
      .get<{ procurement_master_id: number }>(
        `/workflows/${workflowId}/procurement-master-id`
      )
      .then((r) => r.data.procurement_master_id),
  createTask: (data: {
    name: string;
    type: string;
    category_id: number;
    workflow_id: number;
    owner_id?: number;
    due_date?: string;
    dependent_ids?: number[];
  }) => api.post<Task>("/tasks", data).then((r) => r.data),

  // Comments
  getComments: (workflowId: number) =>
    api.get<CommentsWithMeta>(`/comments/${workflowId}`).then((r) => r.data),
  getMentionableUsers: (visibility: string) =>
    api.get<Array<{ id: number; name: string }>>("/comments/mentionable-users", { params: { visibility } })
      .then((r) => r.data),
  addComment: (workflowId: number, comment: string, visible_to?: string | null, mentioned_user_ids?: number[]) =>
    api
      .post<RequestComment>(`/comments/${workflowId}`, {
        comment,
        visible_to: visible_to ?? null,
        mentioned_user_ids: mentioned_user_ids ?? [],
      })
      .then((r) => r.data),
  markCommentsRead: (workflowId: number) =>
    api.post(`/comments/${workflowId}/mark-read`).then((r) => r.data),

  // Workflow config (parent)
  getWorkflowConfigs: () =>
    api.get<WorkflowConfig[]>("/workflow-config/configs").then((r) => r.data),
  createWorkflowConfig: (data: { name: string; description?: string }) =>
    api.post<WorkflowConfig>("/workflow-config/configs", data).then((r) => r.data),
  updateWorkflowConfig: (id: number, data: Partial<WorkflowConfig>) =>
    api.put<WorkflowConfig>(`/workflow-config/configs/${id}`, data).then((r) => r.data),
  cloneWorkflowConfig: (id: number) =>
    api.post<WorkflowConfig>(`/workflow-config/configs/${id}/clone`).then((r) => r.data),
  deleteWorkflowConfig: (id: number) =>
    api.delete(`/workflow-config/configs/${id}`).then((r) => r.data),

  // Workflow template config (steps)
  getTemplateSteps: (configId?: number) =>
    api.get<WorkflowTemplateStep[]>("/workflow-config", { params: configId ? { config_id: configId } : {} }).then((r) => r.data),
  createTemplateStep: (data: Partial<WorkflowTemplateStep>) =>
    api.post<WorkflowTemplateStep>("/workflow-config", data).then((r) => r.data),
  updateTemplateStep: (id: number, data: Partial<WorkflowTemplateStep>) =>
    api
      .put<WorkflowTemplateStep>(`/workflow-config/${id}`, data)
      .then((r) => r.data),
  deleteTemplateStep: (id: number) =>
    api.delete(`/workflow-config/${id}`).then((r) => r.data),

  // Custom field definitions
  getCustomFieldDefinitions: () =>
    api.get<CustomFieldDefinition[]>("/form-config/custom-fields").then((r) => r.data),
  createCustomFieldDefinition: (data: {
    field_key: string;
    field_label: string;
    field_type: string;
    section_name: string;
    sort_order?: number;
    dropdown_options?: { option_value: string; option_label: string; sort_order?: number }[];
  }) => api.post<CustomFieldDefinition>("/form-config/custom-fields", data).then((r) => r.data),
  updateCustomFieldDefinition: (id: number, data: Partial<CustomFieldDefinition>) =>
    api.put<CustomFieldDefinition>(`/form-config/custom-fields/${id}`, data).then((r) => r.data),
  deleteCustomFieldDefinition: (id: number) =>
    api.delete(`/form-config/custom-fields/${id}`).then((r) => r.data),

  // Dropdown options
  addDropdownOption: (fieldId: number, data: { option_value: string; option_label: string; sort_order?: number }) =>
    api.post<DropdownOption>(`/form-config/dropdown-options/${fieldId}`, data).then((r) => r.data),
  deleteDropdownOption: (optionId: number) =>
    api.delete(`/form-config/dropdown-options/${optionId}`).then((r) => r.data),

  // Field dropdown values (standard procurement_master columns)
  getFieldDropdownValues: () =>
    api
      .get<Record<string, { id: number; field_key: string; option_value: string; option_label: string; sort_order: number; is_active: boolean }[]>>("/form-config/field-dropdowns")
      .then((r) => r.data),
  createFieldDropdownValue: (data: { field_key: string; option_value: string; option_label: string; sort_order?: number }) =>
    api.post("/form-config/field-dropdowns", data).then((r) => r.data),
  updateFieldDropdownValue: (id: number, data: { option_value?: string; option_label?: string; sort_order?: number; is_active?: boolean }) =>
    api.put(`/form-config/field-dropdowns/${id}`, data).then((r) => r.data),
  deleteFieldDropdownValue: (id: number) =>
    api.delete(`/form-config/field-dropdowns/${id}`).then((r) => r.data),

  // Form field config
  getFormFieldConfig: (role?: string) =>
    api
      .get<FormFieldConfig[]>("/form-config", { params: role ? { role } : {} })
      .then((r) => r.data),
  upsertFormFieldConfig: (data: Partial<FormFieldConfig>) =>
    api.post<FormFieldConfig>("/form-config", data).then((r) => r.data),
  deleteFormFieldConfig: (id: number) =>
    api.delete(`/form-config/${id}`).then((r) => r.data),

  // Procurement master data
  getProcurementData: (workflowId: number) =>
    api
      .get<Record<string, unknown>>(`/workflows/${workflowId}/procurement-data`)
      .then((r) => r.data),
  updateProcurementData: (
    workflowId: number,
    data: Record<string, string>
  ) =>
    api
      .put(`/workflows/${workflowId}/procurement-data`, data)
      .then((r) => r.data),
};
