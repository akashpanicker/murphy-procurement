import { useState, useEffect, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Eye, FileEdit } from "lucide-react";
import { useWorkflow } from "../hooks/useWorkflow";
import { useAuth } from "../hooks/useAuth";
import { KanbanBoard } from "../components/workflow/KanbanBoard";
import { WorkflowDiagram } from "../components/workflow/WorkflowDiagram";
import { GanttChart } from "../components/workflow/GanttChart";
import { DocumentList } from "../components/documents/DocumentList";
import { CommentsPanel } from "../components/workflow/CommentsPanel";
import { TaskDetailPanel } from "../components/workflow/TaskDetailPanel";
import { SlidePanel } from "../components/common/SlidePanel";
import { FormAutoFill } from "../components/documents/FormAutoFill";
import { FormReadOnlyView } from "../components/documents/FormReadOnlyView";
import { RequiredFieldsPopup } from "../components/workflow/RequiredFieldsPopup";
import { WORKFLOW_STATUS_COLORS } from "../utils/constants";
import { documentService } from "../services/documentService";
import { workflowService } from "../services/workflowService";
import { UserRole } from "../types/auth";
import type { Document } from "../types/document";
import type { Task } from "../types/workflow";
import { usePageTitle } from "../hooks/usePageTitle";

type ViewTab = "kanban" | "workflow" | "gantt" | "documents" | "comments";

const TABS: { key: ViewTab; label: string }[] = [
  { key: "kanban", label: "Kanban" },
  { key: "workflow", label: "Workflow" },
  { key: "gantt", label: "Gantt" },
  { key: "documents", label: "Documents" },
  { key: "comments", label: "Comments" },
];

export function WorkflowView() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { workflow, loading, error, refetch } = useWorkflow(Number(id));
  usePageTitle("Workflow");

  const initialTab = (searchParams.get("tab") as ViewTab) || "kanban";
  const [activeTab, setActiveTab] = useState<ViewTab>(initialTab);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [procurementMasterId, setProcurementMasterId] = useState<number | undefined>();
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Form panel state
  const [showFormPanel, setShowFormPanel] = useState(false);
  const [formFields, setFormFields] = useState<Record<string, string>>({});
  const [formLoading, setFormLoading] = useState(false);
  const [formReadOnly, setFormReadOnly] = useState(true);

  // Required fields popup
  const [showRequiredFields, setShowRequiredFields] = useState(false);

  // Requester visible keys (for read-only view filtering)
  const [requesterVisibleKeys, setRequesterVisibleKeys] = useState<Set<string> | undefined>();

  useEffect(() => {
    if (user && user.role === UserRole.REQUESTER) {
      workflowService
        .getFormFieldConfig(user.role)
        .then((configs) => {
          setRequesterVisibleKeys(
            new Set(configs.filter((c) => c.is_visible).map((c) => c.field_key))
          );
        })
        .catch(() => {});
    }
  }, [user]);

  const loadDocuments = useCallback(async () => {
    if (!id) return;
    setDocsLoading(true);
    try {
      const docs = await documentService.getByWorkflow(Number(id));
      setDocuments(docs);
    } catch {
      // silently fail
    } finally {
      setDocsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) {
      workflowService.getProcurementMasterId(Number(id)).then(setProcurementMasterId).catch(() => {});
    }
  }, [id]);

  useEffect(() => {
    if (activeTab === "documents") {
      loadDocuments();
    }
  }, [activeTab, loadDocuments]);

  const loadProcurementData = useCallback(async () => {
    if (!id) return;
    setFormLoading(true);
    try {
      const data = await workflowService.getProcurementData(Number(id));
      const fields: Record<string, string> = {};
      for (const [key, value] of Object.entries(data)) {
        if (value != null) fields[key] = String(value);
      }
      setFormFields(fields);
    } catch {
      // silently fail
    } finally {
      setFormLoading(false);
    }
  }, [id]);

  const handleViewForm = () => {
    setFormReadOnly(true);
    setShowFormPanel(true);
    loadProcurementData();
  };

  const handleEditForm = () => {
    setFormReadOnly(false);
    setShowFormPanel(true);
    loadProcurementData();
  };

  const handleSaveForm = async () => {
    if (!id) return;
    try {
      await workflowService.updateProcurementData(Number(id), formFields);
      setShowFormPanel(false);
    } catch (err) {
      console.error("Failed to save form:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-sm text-gray-500">Loading workflow...</p>
      </div>
    );
  }

  if (error || !workflow) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-sm text-red-600">{error ?? "Workflow not found."}</p>
      </div>
    );
  }

  const statusColors = WORKFLOW_STATUS_COLORS[workflow.status] ?? {
    bg: "bg-gray-100",
    text: "text-gray-700",
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-1.5rem)]">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-2 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-base font-bold text-gray-900 truncate">{workflow.name}</h1>
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusColors.bg} ${statusColors.text}`}
          >
            {workflow.status}
          </span>
          {/* Overall progress */}
          {workflow.tasks.length > 0 && (() => {
            const total = workflow.tasks.length;
            const completed = workflow.tasks.filter((t) => t.status === "Completed").length;
            const pct = Math.round((completed / total) * 100);
            return (
              <div className="flex items-center gap-1.5 ml-2">
                <div className="h-1.5 w-20 rounded-full bg-gray-200">
                  <div className="h-full rounded-full bg-green-500" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-[10px] text-gray-500 whitespace-nowrap">
                  {completed}/{total} ({pct}%)
                </span>
              </div>
            );
          })()}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleViewForm}
            className="flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <Eye className="h-4 w-4" />
            View
          </button>
          <button
            onClick={handleEditForm}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <FileEdit className="h-4 w-4" />
            Edit Form
          </button>
          <button
            onClick={() => {
              loadProcurementData();
              setShowRequiredFields(true);
            }}
            className="flex items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-sm font-medium text-orange-700 hover:bg-orange-100"
          >
            Required Fields
          </button>
        </div>
      </div>

      {/* Tab bar */}
      <div className="border-b border-gray-200 mb-3 flex-shrink-0">
        <nav className="-mb-px flex gap-4">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`whitespace-nowrap border-b-2 pb-2 text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* View content */}
      <div className="flex-1 min-h-0 overflow-auto">
        {activeTab === "kanban" && (
          <KanbanBoard
            categories={workflow.categories}
            tasks={workflow.tasks}
            workflowId={workflow.id}
            onRefresh={refetch}
            onTaskClick={setSelectedTask}
          />
        )}
        {activeTab === "workflow" && (
          <WorkflowDiagram
            tasks={workflow.tasks}
            categories={workflow.categories}
            onTaskClick={setSelectedTask}
          />
        )}
        {activeTab === "gantt" && (
          <GanttChart tasks={workflow.tasks} categories={workflow.categories} />
        )}
        {activeTab === "documents" && (
          <div className="rounded-lg bg-white p-4 shadow-sm border border-gray-200">
            {docsLoading ? (
              <p className="text-sm text-gray-500">Loading documents...</p>
            ) : (
              <DocumentList
                documents={documents}
                workflowId={workflow.id}
                procurementMasterId={procurementMasterId}
                onDocumentAdded={(doc) => setDocuments((prev) => [...prev, doc])}
                onDocumentDeleted={(docId) =>
                  setDocuments((prev) => prev.filter((d) => d.id !== docId))
                }
              />
            )}
          </div>
        )}
        {activeTab === "comments" && (
          <div className="rounded-lg bg-white shadow-sm border border-gray-200 h-full">
            <CommentsPanel
              workflowId={workflow.id}
              workflowOwnerId={workflow.owner_id}
              workflowOwnerName={workflow.owner_name ?? undefined}
            />
          </div>
        )}
      </div>

      {/* Task detail panel */}
      {selectedTask && (
        <TaskDetailPanel
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onRefresh={() => {
            setSelectedTask(null);
            refetch();
          }}
          allTasks={workflow.tasks}
        />
      )}

      {/* Form view/edit slide panel */}
      <SlidePanel
        isOpen={showFormPanel}
        onClose={() => setShowFormPanel(false)}
        title={formReadOnly ? "View Request" : "Edit Request"}
        width="xl"
        footer={
          !formReadOnly ? (
            <div className="flex gap-2">
              <button
                onClick={handleSaveForm}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Save Changes
              </button>
              <button
                onClick={() => setShowFormPanel(false)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          ) : undefined
        }
      >
        {formLoading ? (
          <p className="text-sm text-gray-500 py-8 text-center">Loading form data...</p>
        ) : formReadOnly ? (
          <FormReadOnlyView fields={formFields} visibleKeys={requesterVisibleKeys} />
        ) : (
          <FormAutoFill
            fields={formFields}
            autoFilledKeys={new Set()}
            onChange={setFormFields}
            visibleKeys={requesterVisibleKeys}
          />
        )}
      </SlidePanel>

      {/* Required fields popup */}
      <RequiredFieldsPopup
        isOpen={showRequiredFields}
        onClose={() => setShowRequiredFields(false)}
        fields={formFields}
        onChange={setFormFields}
        onSave={async () => {
          if (id) {
            await workflowService.updateProcurementData(Number(id), formFields);
            setShowRequiredFields(false);
          }
        }}
      />
    </div>
  );
}
