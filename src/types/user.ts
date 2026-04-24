import { UserRole } from "./auth";

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  roles: string[];
  manager_id: number | null;
  azure_ad_id: string | null;
  is_active: boolean;
  created_at: string;
}

export interface RequesterAdminMapping {
  id: number;
  requester_id: number;
  admin_id: number;
  workflow_config_id: number | null;
  workflow_config_name: string | null;
  requester: User;
  admin: User;
}
