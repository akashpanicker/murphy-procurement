export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
  roles: string[];
  manager_id: number | null;
  azure_ad_id: string | null;
  is_active: boolean;
  created_at: string;
}

// Well-known role constants used in specific business logic (ADMIN bypass, REQUESTER dashboard)
export enum UserRole {
  ADMIN = "ADMIN",
  MANAGER = "MANAGER",
  REQUESTER = "REQUESTER",
  CONTRACTS = "CONTRACTS",
  BUYER = "BUYER",
  REQUESTER_APPROVER = "REQUESTER_APPROVER",
  VENDOR = "VENDOR",
  COST_CONTROLLER = "COST_CONTROLLER",
  GOVERNANCE = "GOVERNANCE",
}
