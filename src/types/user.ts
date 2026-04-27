export interface User {
  id: number;
  email: string;
  name: string;
  role: string;
  roles: string[];
  manager_id: number | null;
  azure_ad_id: string | null;
  flowagent_user_id: number | null;
  is_active: boolean;
  created_at: string;
}

export interface RequesterAdminMapping {
  id: number;
  requester_id: number;
  admin_id: number;
  workflow_config_id: number | null;
  workflow_config_name: string | null;
  flowagent_blueprint_id: number | null;
  requester: User;
  admin: User;
}
