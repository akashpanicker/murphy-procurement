import { useState, useEffect } from "react";
import { FileSearch, Send, PenLine, ArrowLeft, X, Eye } from "lucide-react";
import { DocumentUploader } from "../components/documents/DocumentUploader";
import { FormAutoFill } from "../components/documents/FormAutoFill";
import { FormReadOnlyView } from "../components/documents/FormReadOnlyView";
import { SlidePanel } from "../components/common/SlidePanel";
import { RequiredFieldsPopup } from "../components/workflow/RequiredFieldsPopup";
import { documentService } from "../services/documentService";
import { workflowService } from "../services/workflowService";
import { useNavigate } from "react-router-dom";
import type { Document } from "../types/document";
import type { FormFieldConfig } from "../types/workflow";
import { useAuth } from "../hooks/useAuth";

type Step = "upload" | "form" | "submitting";

export function RequesterUpload() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState<Step>("upload");
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [uploadedDocuments, setUploadedDocuments] = useState<Document[]>([]);
  const [formFields, setFormFields] = useState<Record<string, string>>({});
  const [autoFilledKeys, setAutoFilledKeys] = useState<Set<string>>(new Set());
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showValidation, setShowValidation] = useState(false);

  // View popup
  const [showViewPanel, setShowViewPanel] = useState(false);

  // Required fields popup
  const [showRequiredFields, setShowRequiredFields] = useState(false);

  // Required field configs
  const [requiredConfigs, setRequiredConfigs] = useState<FormFieldConfig[]>([]);

  useEffect(() => {
    if (user) {
      workflowService
        .getFormFieldConfig(user.role)
        .then((configs) => setRequiredConfigs(configs.filter((c) => c.is_required)))
        .catch(() => {});
    }
  }, [user]);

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
      setFormFields(mapped);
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
    try {
      const documentIds = uploadedDocuments.map((d) => d.id);
      const payload = {
        ...formFields,
        ...(documentIds.length > 0 ? { document_ids: documentIds } : {}),
      };
      const workflow = await workflowService.submitRequest(payload);
      navigate(`/workflow/${workflow.id}`);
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
    setFormFields({});
    setAutoFilledKeys(new Set());
    setStep("form");
  };

  const handleDocumentAdded = (doc: Document) => {
    setUploadedDocuments((prev) => [...prev, doc]);
  };

  const handleDocumentDeleted = (docId: number) => {
    setUploadedDocuments((prev) => prev.filter((d) => d.id !== docId));
  };

  return (
    <div>
      {/* Compact header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex items-center gap-2 flex-shrink-0">
          {step !== "upload" && (
            <button
              onClick={() => setStep("upload")}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              title="Back to Upload"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="text-base font-semibold text-gray-900 whitespace-nowrap">
            {formFields["request_id"]
              ? `${formFields["title"] || "Request"} #${formFields["request_id"]}`
              : "New Request"}
          </h1>
        </div>

        {/* Step indicator */}
        <div className="flex flex-1 items-center justify-center gap-2 text-sm">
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

        {/* Action buttons */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {step === "form" && (
            <>
              <button
                onClick={() => setShowViewPanel(true)}
                className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Eye className="h-4 w-4" />
                View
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
                {submitting ? "Submitting..." : "Submit"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 mb-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Step 1: Upload */}
      {step === "upload" && (
        <div className="space-y-4">
          <div className="rounded-lg bg-white p-4 shadow-sm border border-gray-200">
            <DocumentUploader onUpload={handleUpload} />
          </div>

          <div className="flex items-center gap-3 px-2">
            <div className="h-px flex-1 bg-gray-200" />
            <span className="text-xs text-gray-400">or</span>
            <div className="h-px flex-1 bg-gray-200" />
          </div>
          <button
            onClick={handleSkipExtraction}
            className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 hover:border-blue-400 hover:text-blue-600 transition-colors"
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
                  disabled={extracting}
                  className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <FileSearch className="h-4 w-4" />
                  {extracting ? "Extracting..." : "Extract & Auto-Fill"}
                </button>
                <button
                  onClick={handleSkipExtraction}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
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
            onChange={setFormFields}
            documents={uploadedDocuments}
            onDocumentAdded={handleDocumentAdded}
            onDocumentDeleted={handleDocumentDeleted}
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
    </div>
  );
}
