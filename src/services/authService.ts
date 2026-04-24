import api from "./api";
import { AuthUser } from "../types/auth";

export const authService = {
  getMe: () => api.get<AuthUser>("/auth/me").then((r) => r.data),
  devLogin: (email: string) =>
    api.post<{ access_token: string }>("/auth/dev-login", { email }).then((r) => r.data),
};
