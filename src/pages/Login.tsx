import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { LoginButton } from "../components/auth/LoginButton";
import { useAuth } from "../hooks/useAuth";
import { Loader } from "../components/common/Loader";

const AUTH_BYPASS = import.meta.env.VITE_AUTH_BYPASS === "true";

function DevLoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@murphy.local");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email);
      navigate("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-md bg-amber-50 border border-amber-200 px-4 py-2 text-sm text-amber-700">
        Dev Mode — Azure AD bypassed
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          placeholder="admin@murphy.local"
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-blue-600 px-6 py-3 text-lg font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-50"
      >
        {loading ? "Signing in..." : "Dev Login"}
      </button>
    </form>
  );
}

export function Login() {
  const { authError, isLoading, isAuthenticated, user } = useAuth();

  // While checking auth state, show loader
  if (isLoading) {
    return <Loader />;
  }

  // If already authenticated, redirect to dashboard
  if (isAuthenticated && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-lg border border-gray-200">
        {/* Logo / Title */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-blue-600">
            <svg
              className="h-8 w-8 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            Murphy FlowAgent Workflow
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Workflow Management System
          </p>
        </div>

        {/* Auth error message */}
        {authError && (
          <div className="mb-6 rounded-lg bg-red-50 border border-red-200 p-4 text-center">
            <p className="text-sm font-medium text-red-800">{authError}</p>
          </div>
        )}

        {/* Sign-in */}
        <div className="flex flex-col items-center gap-6">
          {AUTH_BYPASS ? (
            <>
              <DevLoginForm />
              <div className="relative w-full">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200"></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-gray-500">Or use mockup</span>
                </div>
              </div>
              <LoginButton />
            </>
          ) : (
            <LoginButton />
          )}
        </div>
      </div>
    </div>
  );
}
