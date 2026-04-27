import { useCallback, useEffect, useRef, useState } from "react";
import {
  Settings,
  Mail,
  Shield,
  Copy,
  ExternalLink,
  Check,
  AlertCircle,
  Info,
} from "lucide-react";
import api from "../services/api";
import { usePageTitle } from "../hooks/usePageTitle";
import { SlidePanel } from "../components/common/SlidePanel";

// (help panel state is a simple boolean)

interface EmailConfig {
  is_custom_active: boolean;
  method: "smtp" | "oauth";
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_from_email: string;
  smtp_password_set: boolean;
  oauth_email: string | null;
  oauth_authorized_at: string | null;
  default_email: string;
}

type MethodTab = "smtp" | "oauth";

export function EmailSetup() {
  usePageTitle("Email Setup");

  // Config state
  const [config, setConfig] = useState<EmailConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState("");

  // Sender mode: "default" or "custom"
  const [senderMode, setSenderMode] = useState<"default" | "custom">("default");

  // Method tab
  const [activeTab, setActiveTab] = useState<MethodTab>("smtp");

  // SMTP form
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpFromEmail, setSmtpFromEmail] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");

  // Action states
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [activating, setActivating] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [authorizing, setAuthorizing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Test email input
  const [testEmail, setTestEmail] = useState("");

  // Help panel
  const [showHelp, setShowHelp] = useState(false);

  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setError(null);
    if (successTimer.current) clearTimeout(successTimer.current);
    successTimer.current = setTimeout(() => setSuccessMsg(""), 4000);
  };

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get<EmailConfig>("/email-config");
      const data = res.data;
      setConfig(data);
      setSenderMode(data.is_custom_active ? "custom" : "default");
      setActiveTab(data.method || "smtp");
      setSmtpHost(data.smtp_host || "");
      setSmtpPort(String(data.smtp_port || 587));
      setSmtpUser(data.smtp_user || "");
      setSmtpFromEmail(data.smtp_from_email || "");
      setSmtpPassword("");
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load email configuration"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  // Handle sender mode toggle
  const handleSenderModeChange = async (mode: "default" | "custom") => {
    setSenderMode(mode);
    setActivating(true);
    setError(null);
    try {
      await api.put("/email-config/activate", {
        is_custom_active: mode === "custom",
      });
      showSuccess(
        mode === "custom"
          ? "Custom email sender activated"
          : "Switched to default email sender"
      );
      await fetchConfig();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update sender mode"
      );
      // Revert on failure
      setSenderMode(mode === "custom" ? "default" : "custom");
    } finally {
      setActivating(false);
    }
  };

  // Save SMTP settings
  const handleSaveSmtp = async () => {
    setSavingSmtp(true);
    setError(null);
    try {
      await api.put("/email-config/smtp", {
        smtp_host: smtpHost,
        smtp_port: parseInt(smtpPort, 10),
        smtp_user: smtpUser,
        smtp_password: smtpPassword || undefined,
        smtp_from_email: smtpFromEmail,
      });
      showSuccess("SMTP settings saved successfully");
      await fetchConfig();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save SMTP settings"
      );
    } finally {
      setSavingSmtp(false);
    }
  };

  // Send test email
  const handleSendTest = async () => {
    if (!testEmail.trim()) return;
    setSendingTest(true);
    setError(null);
    try {
      await api.post("/email-config/test", { to: testEmail.trim() });
      showSuccess(`Test email sent to ${testEmail.trim()}`);
      setTestEmail("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send test email"
      );
    } finally {
      setSendingTest(false);
    }
  };

  // Authorize OAuth
  const handleAuthorize = async () => {
    setAuthorizing(true);
    setError(null);
    try {
      const res = await api.get<{ url: string }>("/email-config/auth-url");
      window.open(res.data.url, "_blank");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to get authorization URL"
      );
    } finally {
      setAuthorizing(false);
    }
  };

  // Copy auth URL to clipboard
  const handleCopyAuthUrl = async () => {
    setError(null);
    try {
      const res = await api.get<{ url: string }>("/email-config/auth-url");
      await navigator.clipboard.writeText(res.data.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to copy authorization link"
      );
    }
  };

  // Reset to default
  const handleReset = async () => {
    setResetting(true);
    setError(null);
    try {
      await api.put("/email-config/reset");
      showSuccess("Email configuration reset to default");
      await fetchConfig();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reset configuration"
      );
    } finally {
      setResetting(false);
    }
  };

  const isCustom = senderMode === "custom";

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Settings className="h-6 w-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900">Email Setup</h1>
        </div>
        <div className="rounded-lg bg-white shadow-sm border border-gray-200 p-8 text-center text-sm text-gray-500">
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center gap-3">
        <Settings className="h-6 w-6 text-blue-600" />
        <h1 className="text-2xl font-bold text-gray-900">Email Setup</h1>
        <button onClick={() => setShowHelp(true)} className="p-1 rounded-full hover:bg-gray-100 text-gray-400 hover:text-blue-600" title="Help">
          <Info className="h-5 w-5" />
        </button>
        {successMsg && (
          <span className="flex items-center gap-1 text-xs text-green-600 animate-pulse">
            <Check className="h-3 w-3" /> {successMsg}
          </span>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Active Sender + Test Email (side by side) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Active Sender Toggle */}
        <div className="rounded-lg bg-white shadow-sm border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-4">
            Active Sender
          </h2>

          <div className="space-y-3">
            <label
              className={`flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors ${
                senderMode === "default"
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 hover:bg-gray-50"
              }`}
            >
              <input
                type="radio"
                name="senderMode"
                checked={senderMode === "default"}
                onChange={() => handleSenderModeChange("default")}
                disabled={activating}
                className="mt-0.5 h-4 w-4 text-blue-600 border-gray-300"
              />
              <div>
                <p className="text-sm font-medium text-gray-900">
                  Default (from environment)
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Emails will be sent from{" "}
                  <span className="font-medium text-gray-700">
                    {config?.default_email || "N/A"}
                  </span>
                </p>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors ${
                senderMode === "custom"
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 hover:bg-gray-50"
              }`}
            >
              <input
                type="radio"
                name="senderMode"
                checked={senderMode === "custom"}
                onChange={() => handleSenderModeChange("custom")}
                disabled={activating}
                className="mt-0.5 h-4 w-4 text-blue-600 border-gray-300"
              />
              <div>
                <p className="text-sm font-medium text-gray-900">Custom</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Configure a custom email sender via SMTP or Microsoft OAuth
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Test Email */}
        <div className="rounded-lg bg-white shadow-sm border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-4">
            Test Email
          </h2>
          <p className="text-xs text-gray-500 mb-4">
            Send a test email using the currently active configuration
            ({senderMode === "custom" ? `Custom — ${activeTab.toUpperCase()}` : "Default"}).
          </p>
          <div className="flex items-center gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && testEmail.trim() && handleSendTest()}
              placeholder="Recipient email"
              className="flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
            />
            <button
              onClick={handleSendTest}
              disabled={sendingTest || !testEmail.trim()}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Mail className="h-4 w-4" />
              {sendingTest ? "Sending..." : "Send Test"}
            </button>
          </div>
        </div>
      </div>

      {/* Custom Email Setup */}
      <div
        className={`rounded-lg bg-white shadow-sm border border-gray-200 transition-opacity ${
          isCustom ? "opacity-100" : "opacity-50 pointer-events-none"
        }`}
      >
        {/* Method Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex">
            <button
              onClick={() => setActiveTab("smtp")}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "smtp"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              <span className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                SMTP Credentials
              </span>
            </button>
            <button
              onClick={() => setActiveTab("oauth")}
              className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "oauth"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              <span className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Microsoft OAuth
              </span>
            </button>
          </nav>
        </div>

        {/* SMTP Tab Content */}
        {activeTab === "smtp" && (
          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500">
                  Host
                </label>
                <input
                  type="text"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="smtp.office365.com"
                  className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500">
                  Port
                </label>
                <input
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  placeholder="587"
                  className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Email
              </label>
              <input
                type="email"
                value={smtpFromEmail}
                onChange={(e) => setSmtpFromEmail(e.target.value)}
                placeholder="noreply@company.com"
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Password
              </label>
              <input
                type="password"
                value={smtpPassword}
                onChange={(e) => setSmtpPassword(e.target.value)}
                placeholder={
                  config?.smtp_password_set
                    ? "Password is set (leave blank to keep)"
                    : "Enter SMTP password"
                }
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
              />
              {config?.smtp_password_set && (
                <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                  <Check className="h-3 w-3" />
                  Password is currently set
                </p>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={handleSaveSmtp}
                disabled={savingSmtp}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingSmtp ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        )}

        {/* OAuth Tab Content */}
        {activeTab === "oauth" && (
          <div className="p-6 space-y-5">
            {/* Authorization Status */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-2">
                Authorization Status
              </h3>
              {config?.oauth_email && config?.oauth_authorized_at ? (
                <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                      <Check className="h-3 w-3" />
                      Authorized
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-gray-700">
                    <span className="font-medium">{config.oauth_email}</span>
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Authorized on{" "}
                    {new Date(config.oauth_authorized_at).toLocaleDateString(
                      undefined,
                      {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )}
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                      <AlertCircle className="h-3 w-3" />
                      Not Authorized
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    Authorize a Microsoft account to send emails via OAuth.
                  </p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleAuthorize}
                disabled={authorizing}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ExternalLink className="h-4 w-4" />
                {authorizing ? "Opening..." : "Authorize Email"}
              </button>
            </div>

            {/* Copy Authorization Link */}
            <div className="border-t border-gray-200 pt-5">
              <h3 className="text-sm font-semibold text-gray-900 mb-2">
                Copy Authorization Link
              </h3>
              <p className="text-xs text-gray-500 mb-3">
                Copy the authorization URL to share or open in a different
                browser.
              </p>
              <button
                onClick={handleCopyAuthUrl}
                className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-green-600" />
                    <span className="text-green-600">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Link
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Reset to Default */}
      <div className="flex justify-end">
        <button
          onClick={handleReset}
          disabled={resetting}
          className="flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {resetting ? "Resetting..." : "Reset to Default"}
        </button>
      </div>

      {/* Help Panel — single comprehensive guide */}
      <SlidePanel
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        title={
          <span className="flex items-center gap-2">
            <Info className="h-5 w-5 text-blue-600" />
            Email Setup Guide
          </span>
        }
        width="lg"
      >
        <div className="space-y-6 text-sm text-gray-700">
          {/* Overview */}
          <div>
            <p>This screen configures how the application sends email notifications — new requests, task assignments, approvals, and comments.</p>
          </div>

          {/* Recommended — OAuth via IT */}
          <div className="rounded-lg border-2 border-blue-300 bg-blue-50 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-4 w-4 text-blue-600" />
              <h3 className="font-semibold text-blue-900">Recommended: Microsoft OAuth via IT Support</h3>
            </div>
            <p className="text-blue-800 mb-3">The easiest and most secure way to set up email. No passwords needed — IT support authorizes your organization's email (e.g., <code className="text-xs bg-blue-100 px-1 rounded">noreply@yourcompany.com</code>) with one click.</p>
            <ol className="list-decimal pl-5 space-y-2 text-blue-800">
              <li>Go to the <strong>Microsoft OAuth</strong> tab below</li>
              <li>Click <strong>Copy Authorization Link</strong></li>
              <li>Send the link to your IT support team via email or chat</li>
              <li>IT clicks the link, signs in with the sender email, and approves</li>
              <li>Come back here — you'll see the authorized email appear</li>
              <li>Switch Active Sender to <strong>Custom</strong> and send a test email</li>
            </ol>
            <p className="text-blue-600 mt-3 text-xs font-medium">IT support does NOT need access to this application. They only click the link, sign in, and approve — that's it.</p>
          </div>

          {/* Three methods */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">All Email Methods</h3>
            <div className="space-y-3">
              <div className="rounded-lg border border-gray-200 p-3">
                <p className="font-medium text-gray-900">1. Default (Environment)</p>
                <p className="text-gray-500 mt-1">Pre-configured email from server settings. No setup needed. Always available as a safety fallback — if custom email fails, the system automatically uses this.</p>
              </div>
              <div className="rounded-lg border border-gray-200 p-3">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-gray-500" />
                  <p className="font-medium text-gray-900">2. SMTP Credentials</p>
                </div>
                <p className="text-gray-500 mt-1">Traditional email server setup. Enter your SMTP host, port, email, and password (or app password if MFA is enabled). Best for organizations not on Microsoft 365.</p>
                <div className="mt-2 text-xs text-gray-400">
                  Typical settings: Host <code className="bg-gray-100 px-1 rounded">smtp.office365.com</code>, Port <code className="bg-gray-100 px-1 rounded">587</code>
                </div>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50/30 p-3">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-blue-500" />
                  <p className="font-medium text-gray-900">3. Microsoft OAuth</p>
                  <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-medium">Recommended</span>
                </div>
                <p className="text-gray-500 mt-1">Authorize a Microsoft 365 email directly — no passwords stored. You can authorize yourself or share a link with IT support to authorize a shared mailbox.</p>
              </div>
            </div>
          </div>

          {/* Testing */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">Testing & Reverting</h3>
            <ul className="list-disc pl-5 space-y-1 text-gray-600">
              <li>Use the <strong>Test Email</strong> tile to verify your setup before going live</li>
              <li>The test uses whichever method is currently active (Default or Custom)</li>
              <li>Click <strong>Reset to Default</strong> at any time to revert — your custom config stays saved but inactive</li>
              <li>If custom email fails during normal use, the system silently falls back to default</li>
            </ul>
          </div>

          {/* OAuth re-auth note */}
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="font-medium text-amber-800">OAuth Token Expiry</p>
            <p className="text-amber-700 mt-1">OAuth tokens are long-lived but may expire after extended inactivity. If emails stop working, click <strong>Authorize Email</strong> again or send a new authorization link to IT support.</p>
          </div>
        </div>
      </SlidePanel>
    </div>
  );
}
