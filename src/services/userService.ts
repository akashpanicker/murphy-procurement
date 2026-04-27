import api from "./api";
import { User, RequesterAdminMapping } from "../types/user";

export const userService = {
  list: () => api.get<User[]>("/users").then((r) => r.data),
  create: (data: { email: string; name: string; role: string; roles?: string[]; manager_id?: number; azure_ad_id?: string }) =>
    api.post<User>("/users", data).then((r) => r.data),
  update: (id: number, data: { role?: string; roles?: string[]; manager_id?: number; is_active?: boolean }) =>
    api.put<User>(`/users/${id}`, data).then((r) => r.data),
  syncFlowAgentIds: () =>
    api.post<{ updated: number; total_fa_users: number }>("/users/sync-flowagent-ids").then((r) => r.data),
  searchAzureAD: (email: string) =>
    api.get<Array<{ id: string; displayName: string; mail: string }>>(`/users/azure-ad/search?email=${email}`).then((r) => r.data),
  getRequesterMappings: () =>
    api.get<RequesterAdminMapping[]>("/users/requester-mappings").then((r) => r.data),
  createRequesterMapping: (data: { requester_id: number; admin_id?: number; workflow_config_id?: number; flowagent_blueprint_id?: number }) =>
    api.post<RequesterAdminMapping>("/users/requester-mappings", data).then((r) => r.data),
  updateRequesterMapping: (id: number, data: { workflow_config_id?: number }) =>
    api.put<RequesterAdminMapping>(`/users/requester-mappings/${id}`, data).then((r) => r.data),
  deleteRequesterMapping: (id: number) =>
    api.delete(`/users/requester-mappings/${id}`).then((r) => r.data),
  getMyRequesterConfig: () =>
    api
      .get<{
        has_mapping: boolean;
        has_template: boolean;
        blueprint_tasks: Array<{
          fa_task_id: number;
          task_name: string;
          category_name: string;
          duration_days: number;
          is_active: boolean;
          owner_name: string | null;
        }>;
      }>("/users/my-requester-config")
      .then((r) => r.data),
};
