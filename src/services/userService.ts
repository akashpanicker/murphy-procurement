import api from "./api";
import { User, RequesterAdminMapping } from "../types/user";

export const userService = {
  list: () => api.get<User[]>("/users").then((r) => r.data),
  create: (data: { email: string; name: string; role: string; roles?: string[]; manager_id?: number; azure_ad_id?: string }) =>
    api.post<User>("/users", data).then((r) => r.data),
  update: (id: number, data: { role?: string; roles?: string[]; manager_id?: number; is_active?: boolean }) =>
    api.put<User>(`/users/${id}`, data).then((r) => r.data),
  searchAzureAD: (email: string) =>
    api.get<Array<{ id: string; displayName: string; mail: string }>>(`/users/azure-ad/search?email=${email}`).then((r) => r.data),
  getRequesterMappings: () =>
    api.get<RequesterAdminMapping[]>("/users/requester-mappings").then((r) => r.data),
  createRequesterMapping: (data: { requester_id: number; admin_id: number; workflow_config_id?: number }) =>
    api.post<RequesterAdminMapping>("/users/requester-mappings", data).then((r) => r.data),
  deleteRequesterMapping: (id: number) =>
    api.delete(`/users/requester-mappings/${id}`).then((r) => r.data),
};
