import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import api from "../services/api";

export function TaskAction() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");
  const [taskId, setTaskId] = useState<number | null>(null);
  const [workflowId, setWorkflowId] = useState<number | null>(null);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("No callback token provided.");
      return;
    }

    const processToken = async () => {
      try {
        const res = await api.get<{
          status: string;
          message: string;
          task_id: number;
        }>(`/tasks/callback?token=${encodeURIComponent(token)}`);

        setStatus("success");
        setMessage(res.data.message);
        setTaskId(res.data.task_id);
      } catch (err: unknown) {
        setStatus("error");
        if (err && typeof err === "object" && "response" in err) {
          const axiosErr = err as { response?: { data?: { detail?: string } } };
          setMessage(axiosErr.response?.data?.detail || "Failed to process callback.");
        } else {
          setMessage("Failed to process callback.");
        }
      }
    };

    processToken();
  }, [token]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-lg border border-gray-200 text-center">
        {status === "loading" && (
          <div className="space-y-4">
            <Loader2 className="mx-auto h-12 w-12 text-blue-600 animate-spin" />
            <p className="text-gray-600">Processing your action...</p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4">
            <CheckCircle className="mx-auto h-12 w-12 text-green-600" />
            <h2 className="text-xl font-bold text-gray-900">Success</h2>
            <p className="text-gray-600">{message}</p>
            <div className="pt-4">
              <Link
                to="/dashboard"
                className="inline-block rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                Go to Dashboard
              </Link>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4">
            <XCircle className="mx-auto h-12 w-12 text-red-600" />
            <h2 className="text-xl font-bold text-gray-900">Error</h2>
            <p className="text-gray-600">{message}</p>
            <div className="pt-4">
              <Link
                to="/dashboard"
                className="inline-block rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                Go to Dashboard
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
