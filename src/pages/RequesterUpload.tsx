import { useState, useEffect } from "react";
import { FileSearch, Send, PenLine, ArrowLeft, X, Eye, History, Check, ExternalLink, MessageSquare, RefreshCw } from "lucide-react";

/** Return today's date as YYYY-MM-DD in local timezone (not UTC). */
function localToday(): string {
  return formatLocalDate(new Date());
}

/** Format a Date as YYYY-MM-DD in local timezone (avoids UTC shift from toISOString). */
function formatLocalDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Parse a YYYY-MM-DD string as a local Date (not UTC). */
function parseLocalDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
import { DocumentUploader } from "../components/documents/DocumentUploader";
import { DocumentList } from "../components/documents/DocumentList";
import { FormAutoFill } from "../components/documents/FormAutoFill";
import { FormReadOnlyView } from "../components/documents/FormReadOnlyView";
import { SlidePanel } from "../components/common/SlidePanel";
import { RequiredFieldsPopup } from "../components/workflow/RequiredFieldsPopup";
import { ProcurementHistoryTimeline } from "../components/workflow/ProcurementHistoryTimeline";
import { CommentsPanel } from "../components/workflow/CommentsPanel";
import { documentService } from "../services/documentService";
import { workflowService, type ProcurementHistoryEntry } from "../services/workflowService";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { Document } from "../types/document";
import type { FormFieldConfig } from "../types/workflow";
import { useAuth } from "../hooks/useAuth";
import { userService } from "../services/userService";
import { SUCCESS_MESSAGES } from "../utils/constants";
import { usePageTitle } from "../hooks/usePageTitle";

const FLOWAGENT_APP_URL = import.meta.env.VITE_FLOWAGENT_APP_URL || "";

type Step = "upload" | "form" | "submitting";

export function RequesterUpload() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const editWorkflowId = searchParams.get("edit");
  const isEditMode = !!editWorkflowId;

  const [step, setStep] = useState<Step>(isEditMode ? "form" : "upload");
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [uploadedDocuments, setUploadedDocuments] = useState<Document[]>([]);
  const [formFields, setFormFields] = useState<Record<string, string>>(
    isEditMode
      ? {}
      : { priority: "Medium", request_start_date: localToday(), requestor: user?.name || "" }
  );
  const [autoFilledKeys, setAutoFilledKeys] = useState<Set<string>>(new Set());
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showValidation, setShowValidation] = useState(false);
  const [procurementMasterId, setProcurementMasterId] = useState<number | null>(null);
  const [flowagentWorkflowId, setFlowagentWorkflowId] = useState<string | null>(null);
  const [taskProgress, setTaskProgress] = useState<{ completed: number; total: number; currentStep: string | null } | null>(null);
  const [syncingDetail, setSyncingDetail] = useState(false);
  const [requesterConfig, setRequesterConfig] = useState<{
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
  } | null>(null);

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [successMessage]);

  // View popup
  const [showViewPanel, setShowViewPanel] = useState(false);

  // Required fields popup
  const [showRequiredFields, setShowRequiredFields] = useState(false);

  // History panel
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<ProcurementHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Comment panel — auto-open if linked from email with ?comments=open
  const [commentPanelOpen, setCommentPanelOpen] = useState(
    searchParams.get("comments") === "open"
  );

  // Comment count for badge
  const [commentCount, setCommentCount] = useState(0);
  const [unreadCommentCount, setUnreadCommentCount] = useState(0);
  const [hasUnreadComments, setHasUnreadComments] = useState(false);

  // Manual due date override flag
  const [dueDateManuallySet, setDueDateManuallySet] = useState(false);

  // Past date warning (inline banner instead of confirm popup)
  const [pastDateWarning, setPastDateWarning] = useState(false);

  // Required field configs
  const [requiredConfigs, setRequiredConfigs] = useState<FormFieldConfig[]>([]);

  // Derived: disable upload when no mapping
  const noMapping = !isEditMode && !!requesterConfig && !requesterConfig.has_mapping;

  useEffect(() => {
    if (user) {
      workflowService
        .getFormFieldConfig()
        .then((configs) => {
          const userRoles = user.roles?.length ? user.roles : [user.role];
          const roleConfigs = configs.filter((c) => userRoles.includes(c.role) && c.is_required);
          // Deduplicate by field_key — multi-role users may have the same field required by multiple roles
          const seen = new Set<string>();
          const deduped = roleConfigs.filter((c) => {
            if (seen.has(c.field_key)) return false;
            seen.add(c.field_key);
            return true;
          });
          setRequiredConfigs(deduped);
        })
        .catch(() => {});
    }
  }, [user]);

  // Fetch requester config for new requests (due date calculation + mapping warning)
  useEffect(() => {
    if (!isEditMode) {
      userService.getMyRequesterConfig().then(setRequesterConfig).catch(() => {});
    }
  }, [isEditMode]);

  // Auto-fill assigned_to: use first task's owner, unless it's the requester themselves — then use second task's owner
  const assignedToFromBlueprint = (() => {
    const tasks = requesterConfig?.blueprint_tasks;
    if (!tasks?.length) return "";
    const firstOwner = tasks[0]?.owner_name;
    if (firstOwner && firstOwner !== user?.name) return firstOwner;
    return tasks[1]?.owner_name || firstOwner || "";
  })();
  useEffect(() => {
    if (!isEditMode && assignedToFromBlueprint) {
      setFormFields((prev) => {
        if (prev.assigned_to) return prev; // don't overwrite if already set
        return { ...prev, assigned_to: assignedToFromBlueprint };
      });
    }
  }, [isEditMode, assignedToFromBlueprint]);

  // Auto-calculate due date from template durations (sum all subtask durations)
  useEffect(() => {
    if (dueDateManuallySet) return;
    if (!requesterConfig?.has_template || !requesterConfig.blueprint_tasks.length) return;
    const startDate =
      formFields.request_start_date || localToday();
    const activeTasks = requesterConfig.blueprint_tasks.filter((t) => t.is_active);
    if (activeTasks.length === 0) return;
    const totalDuration = activeTasks.reduce((sum, t) => sum + t.duration_days, 0);
    const start = parseLocalDate(startDate);
    start.setDate(start.getDate() + totalDuration);
    const calculatedDue = formatLocalDate(start);
    setFormFields((prev) => ({ ...prev, due_date: calculatedDue }));
  }, [formFields.request_start_date, requesterConfig, dueDateManuallySet]);

  // Auto-calculate triage date: term_end_date - notification_days - 30
  useEffect(() => {
    if (isEditMode) return;
    if (!formFields.term_end_date) return;
    try {
      const termEnd = parseLocalDate(formFields.term_end_date);
      const notificationDays = parseInt(formFields.notification_days || "0", 10) || 0;
      termEnd.setDate(termEnd.getDate() - notificationDays - 30);
      const triage = formatLocalDate(termEnd);
      setFormFields((prev) => ({ ...prev, triage_date: triage }));
    } catch { /* invalid date */ }
  }, [formFields.term_end_date, formFields.notification_days, isEditMode]);

  // Check if request_start_date is in the past and show inline warning
  useEffect(() => {
    const today = localToday();
    setPastDateWarning(!isEditMode && !!formFields.request_start_date && formFields.request_start_date < today);
  }, [formFields.request_start_date, isEditMode]);

  // Load existing data in edit mode
  useEffect(() => {
    if (!editWorkflowId) return;
    const wfId = Number(editWorkflowId);
    workflowService
      .getProcurementData(wfId)
      .then((data) => {
        const fields: Record<string, string> = {};
        for (const [k, v] of Object.entries(data)) {
          if (v != null) fields[k] = String(v);
        }
        // Extract flowagent_workflow_id and task progress from procurement data
        if (data.flowagent_workflow_id) {
          setFlowagentWorkflowId(String(data.flowagent_workflow_id));
        }
        if (data.total_tasks != null) {
          setTaskProgress({ completed: Number(data.completed_tasks || 0), total: Number(data.total_tasks), currentStep: (data.current_step as string) || null });
        }
        setFormFields(fields);
        setStep("form");
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load procurement data");
      });
    // Fetch procurement master ID and documents
    workflowService
      .getProcurementMasterId(wfId)
      .then((pmId) => {
        setProcurementMasterId(pmId);
      })
      .catch(() => {});
    documentService
      .getByWorkflow(wfId)
      .then((docs) => setUploadedDocuments(docs))
      .catch(() => {});
    // Fetch comment count for badge
    workflowService
      .getComments(wfId)
      .then((data) => {
        setCommentCount(data.comments.length);
        setUnreadCommentCount(data.unread_count);
        setHasUnreadComments(data.has_unread);
      })
      .catch(() => {});
  }, [editWorkflowId]);

  const handleUpload = async (files: File[]) => {
    setUploadedFiles((prev) => [...prev, ...files]);
    setError(null);
  };

  const handleExtract = async () => {
    if (uploadedFiles.length === 0) return;
    setExtracting(true);
    setError(null);
    try {
      const docPromises = uploadedFiles.map((file) =>
        documentService.upload(file, undefined, undefined, undefined, "AUTOFILL_SOURCE")
      );
      const docs = await Promise.all(docPromises);
      setUploadedDocuments(docs);
      const result = await documentService.extractMultiple(uploadedFiles);
      const mapped = result.mapped_fields;
      // Merge extracted fields but never overwrite protected fields
      setFormFields((prev) => {
        const { assigned_to: _at, requestor: _req, request_start_date: _rsd, due_date: _dd, ...restMapped } = mapped;
        return {
          ...prev,
          ...restMapped,
          requestor: prev.requestor || user?.name || "",
          assigned_to: prev.assigned_to || "",
          request_start_date: prev.request_start_date || localToday(),
        };
      });
      setAutoFilledKeys(new Set(Object.keys(mapped)));
      setStep("form");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract document data");
    } finally {
      setExtracting(false);
    }
  };

  const validateRequiredFields = (): boolean => {
    for (const cfg of requiredConfigs) {
      if (!formFields[cfg.field_key]?.trim()) {
        return false;
      }
    }
    return true;
  };

  const handleSubmit = async () => {
    setShowValidation(true);
    if (!validateRequiredFields()) {
      setError("Please fill all required fields before submitting.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);
    try {
      if (isEditMode) {
        await workflowService.updateProcurementData(Number(editWorkflowId), formFields);
        setSuccessMessage(SUCCESS_MESSAGES.CHANGES_SAVED);
      } else {
        const documentIds = uploadedDocuments.map((d) => d.id);
        const payload = {
          ...formFields,
          ...(documentIds.length > 0 ? { document_ids: documentIds } : {}),
        };
        await workflowService.submitRequest(payload);
        navigate("/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit procurement request");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkipExtraction = async () => {
    if (uploadedFiles.length > 0) {
      try {
        const docPromises = uploadedFiles.map((file) =>
          documentService.upload(file, undefined, undefined, undefined, "ATTACHMENT")
        );
        const docs = await Promise.all(docPromises);
        setUploadedDocuments(docs);
      } catch {
        // Continue even if upload fails
      }
    }
    const startDate = localToday();
    const defaults: Record<string, string> = {
      priority: "Medium",
      request_start_date: startDate,
      requestor: user?.name || "",
    };
    // Pre-fill assigned_to from blueprint
    if (assignedToFromBlueprint) {
      defaults.assigned_to = assignedToFromBlueprint;
    }
    // Pre-fill due_date from blueprint durations
    if (requesterConfig?.blueprint_tasks?.length) {
      const activeTasks = requesterConfig.blueprint_tasks.filter((t) => t.is_active);
      if (activeTasks.length > 0) {
        const totalDuration = activeTasks.reduce((sum, t) => sum + t.duration_days, 0);
        const start = parseLocalDate(startDate);
        start.setDate(start.getDate() + totalDuration);
        defaults.due_date = formatLocalDate(start);
      }
    }
    setFormFields(defaults);
    setAutoFilledKeys(new Set());
    setDueDateManuallySet(false);
    setStep("form");
  };

  const handleDocumentAdded = (doc: Document) => {
    setUploadedDocuments((prev) => [...prev, doc]);
  };

  const handleDocumentDeleted = (docId: number) => {
    setUploadedDocuments((prev) => prev.filter((d) => d.id !== docId));
  };

  const handleOpenHistory = async () => {
    setShowHistoryPanel(true);
    if (!editWorkflowId) return;
    setHistoryLoading(true);
    try {
      const data = await workflowService.getProcurementHistory(Number(editWorkflowId));
      setHistoryEntries(data);
    } catch {
      /* empty state shown */
    } finally {
      setHistoryLoading(false);
    }
  };

  // Full title matching landing page format: "PR-{request_id} | {vendor_name} | {title}"
  const headerTitle = isEditMode
    ? formFields["request_id"]
      ? `PR-${formFields["request_id"]}${formFields["vendor_name"] ? ` | ${formFields["vendor_name"]}` : ""} | ${formFields["title"] || "Request"}`
      : "Edit Request"
    : "New Request";
  usePageTitle(headerTitle);

  // Sync single workflow status from FlowAgent
  const handleSyncDetail = async () => {
    if (!editWorkflowId || syncingDetail) return;
    setSyncingDetail(true);
    try {
      await workflowService.syncFlowAgentStatus([Number(editWorkflowId)], true);
      // Re-fetch procurement data to get updated task counts
      const data = await workflowService.getProcurementData(Number(editWorkflowId));
      if (data.total_tasks != null) {
        setTaskProgress({ completed: Number(data.completed_tasks || 0), total: Number(data.total_tasks), currentStep: (data.current_step as string) || null });
      }
    } catch { /* ignore */ } finally {
      setSyncingDetail(false);
    }
  };

  return (
    <div>
      {/* Compact header — Row 1 */}
      <div className="flex items-center gap-3 mb-1">
        <div className="flex items-center gap-2 flex-shrink-0 min-w-0 max-w-[420px]">
          <button
            onClick={() => {
              if (isEditMode || step === "upload") {
                navigate(-1);
              } else {
                setStep("upload");
              }
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors flex-shrink-0"
            title="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1
            className="text-base font-semibold text-gray-900 line-clamp-2 leading-tight"
            title={headerTitle}
          >
            {headerTitle}
          </h1>
        </div>

        {/* Center: Steppers + Progress */}
        <div className="flex flex-1 flex-col items-center justify-center gap-1">
          {/* Step indicator */}
          <div className="flex items-center gap-2 text-sm">
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-medium ${
                step === "upload" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"
              }`}
            >
              1. Upload
            </span>
            <span className="text-gray-300">/</span>
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-medium ${
                step === "form" ? "bg-blue-100 text-blue-700" : step === "upload" ? "bg-gray-100 text-gray-400" : "bg-green-100 text-green-700"
              }`}
            >
              2. Fill Form
            </span>
            <span className="text-gray-300">/</span>
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-medium ${
                submitting ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-400"
              }`}
            >
              3. Submit
            </span>
          </div>
          {/* Task progress (edit mode only) */}
          {isEditMode && taskProgress && (
            <div className="flex items-center gap-2">
              <div className="w-24 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${taskProgress.completed === taskProgress.total && taskProgress.total > 0 ? "bg-green-500" : "bg-blue-600"}`}
                  style={{ width: `${taskProgress.total > 0 ? (taskProgress.completed / taskProgress.total) * 100 : 0}%` }}
                />
              </div>
              <span className="text-xs text-gray-500">{taskProgress.completed}/{taskProgress.total}</span>
              {taskProgress.currentStep && (
                <span className="text-xs text-gray-400 truncate max-w-[120px]">{taskProgress.currentStep}</span>
              )}
              <button
                onClick={handleSyncDetail}
                disabled={syncingDetail}
                className="p-0.5 text-gray-400 hover:text-blue-600 disabled:opacity-50"
                title="Refresh status from FlowAgent"
              >
                <RefreshCw className={`h-3 w-3 ${syncingDetail ? "animate-spin" : ""}`} />
              </button>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {step === "form" && (
            <>
              {isEditMode && (
                <button
                  onClick={() => setCommentPanelOpen(true)}
                  className="relative flex items-center justify-center rounded-lg border border-gray-300 px-2 py-1.5 text-gray-700 hover:bg-gray-50"
                  title="Comments"
                >
                  <MessageSquare className="h-4 w-4" />
                  {commentCount > 0 && (
                    <span
                      className={`absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
                        hasUnreadComments ? "bg-red-500" : "bg-gray-400"
                      }`}
                    >
                      {hasUnreadComments ? unreadCommentCount : commentCount}
                    </span>
                  )}
                </button>
              )}
              {flowagentWorkflowId && FLOWAGENT_APP_URL && (
                <a
                  href={`${FLOWAGENT_APP_URL}/workflow-manager-edit/${flowagentWorkflowId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center rounded-lg border border-gray-300 px-2 py-1.5 text-blue-600 hover:bg-blue-50"
                  title="Open in FlowAgent"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
              {isEditMode && (
                <button
                  onClick={handleOpenHistory}
                  className="flex items-center justify-center rounded-lg border border-gray-300 px-2 py-1.5 text-gray-700 hover:bg-gray-50"
                  title="History"
                >
                  <History className="h-4 w-4" />
                </button>
              )}
              <button
                onClick={() => setShowViewPanel(true)}
                className="flex items-center justify-center rounded-lg border border-gray-300 px-2 py-1.5 text-gray-700 hover:bg-gray-50"
                title="View"
              >
                <Eye className="h-4 w-4" />
              </button>
              <button
                onClick={() => setShowRequiredFields(true)}
                className="flex items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-sm font-medium text-orange-700 hover:bg-orange-100"
              >
                Required
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? "Saving..." : isEditMode ? "Save" : "Submit"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Header — Row 2: Success message (fixed height so it doesn't shift layout) */}
      <div className="h-6 mb-3">
        {successMessage && (
          <span className="flex items-center justify-center gap-1 text-xs text-green-600 animate-pulse text-center">
            <Check className="h-3 w-3" /> {successMessage}
          </span>
        )}
      </div>

      {/* Template mapping warning */}
      {!isEditMode && requesterConfig && (!requesterConfig.has_mapping || !requesterConfig.has_template) && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 mb-4">
          <p className="text-sm text-amber-700">
            {!requesterConfig.has_mapping
              ? "No requester mapping configured. Please add workflow from Requester Mapping screen."
              : "No workflow template assigned. FlowAgent workflow will not be created."}
          </p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 mb-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Past date warning */}
      {pastDateWarning && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 mb-3">
          <p className="text-sm text-amber-700">Request Start Date is in the past. Please verify before submitting.</p>
        </div>
      )}

      {/* Step 1: Upload */}
      {step === "upload" && (
        <div className="space-y-4">
          <div className={`rounded-lg bg-white p-4 shadow-sm border border-gray-200${noMapping ? " opacity-50 pointer-events-none" : ""}`}>
            <DocumentUploader onUpload={handleUpload} />
          </div>

          <div className="flex items-center gap-3 px-2">
            <div className="h-px flex-1 bg-gray-200" />
            <span className="text-xs text-gray-400">or</span>
            <div className="h-px flex-1 bg-gray-200" />
          </div>
          <button
            onClick={handleSkipExtraction}
            disabled={noMapping}
            className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 hover:border-blue-400 hover:text-blue-600 transition-colors disabled:opacity-50 disabled:pointer-events-none"
          >
            <PenLine className="h-4 w-4" />
            Manual Fill
          </button>

          {uploadedFiles.length > 0 && (
            <div className="rounded-lg bg-white p-4 shadow-sm border border-gray-200">
              <h3 className="mb-2 text-sm font-semibold text-gray-900">
                {uploadedFiles.length} file(s) ready
              </h3>
              <ul className="mb-3 space-y-1">
                {uploadedFiles.map((f, i) => (
                  <li key={i} className="flex items-center justify-between text-sm text-gray-600">
                    <span>{f.name} ({(f.size / 1024).toFixed(1)} KB)</span>
                    <button
                      onClick={() => setUploadedFiles((prev) => prev.filter((_, idx) => idx !== i))}
                      className="ml-2 text-gray-400 hover:text-red-500"
                      title="Remove file"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-3">
                <button
                  onClick={handleExtract}
                  disabled={extracting || noMapping}
                  className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <FileSearch className="h-4 w-4" />
                  {extracting ? "Extracting..." : "Extract & Auto-Fill"}
                </button>
                <button
                  onClick={handleSkipExtraction}
                  disabled={noMapping}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Skip (Manual Fill)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 2: Form */}
      {step === "form" && (
        <div className="rounded-lg bg-white shadow-sm border border-gray-200">
          <FormAutoFill
            fields={formFields}
            autoFilledKeys={autoFilledKeys}
            onChange={(updated) => {
              // Detect manual due_date change
              if (updated.due_date !== formFields.due_date) {
                setDueDateManuallySet(true);
              }
              setFormFields(updated);
            }}
            documents={uploadedDocuments}
            onDocumentAdded={handleDocumentAdded}
            onDocumentDeleted={handleDocumentDeleted}
            procurementMasterId={procurementMasterId ?? undefined}
            showValidation={showValidation}
          />
        </div>
      )}

      {/* View panel */}
      <SlidePanel
        isOpen={showViewPanel}
        onClose={() => setShowViewPanel(false)}
        title="Preview Request"
        width="xl"
      >
        <FormReadOnlyView fields={formFields} />
        {uploadedDocuments.length > 0 && (
          <div className="border-t border-gray-200 mt-4 pt-4">
            <DocumentList documents={uploadedDocuments} readOnly />
          </div>
        )}
      </SlidePanel>

      {/* History panel */}
      <SlidePanel
        isOpen={showHistoryPanel}
        onClose={() => setShowHistoryPanel(false)}
        title="Edit History"
        width="xl"
      >
        {historyLoading ? (
          <p className="text-sm text-gray-500 py-12 text-center">Loading history...</p>
        ) : (
          <ProcurementHistoryTimeline entries={historyEntries} />
        )}
      </SlidePanel>

      {/* Required fields popup */}
      <RequiredFieldsPopup
        isOpen={showRequiredFields}
        onClose={() => setShowRequiredFields(false)}
        fields={formFields}
        onChange={setFormFields}
        onSave={async () => {
          setShowRequiredFields(false);
        }}
      />

      {/* Comments panel */}
      <SlidePanel
        isOpen={commentPanelOpen}
        onClose={() => {
          setCommentPanelOpen(false);
          // Mark as read and refresh count
          if (editWorkflowId) {
            workflowService.markCommentsRead(Number(editWorkflowId)).catch(() => {});
            setHasUnreadComments(false);
            setUnreadCommentCount(0);
            workflowService
              .getComments(Number(editWorkflowId))
              .then((data) => setCommentCount(data.comments.length))
              .catch(() => {});
          }
        }}
        title="Comments"
        width="lg"
      >
        {editWorkflowId && <CommentsPanel workflowId={Number(editWorkflowId)} />}
      </SlidePanel>
    </div>
  );
}
