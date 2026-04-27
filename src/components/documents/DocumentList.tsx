import { useState, useRef } from "react";
import {
  FileText,
  ExternalLink,
  Trash2,
  Plus,
  File,
  FileSpreadsheet,
  Image,
} from "lucide-react";
import { Document } from "../../types/document";
import { documentService } from "../../services/documentService";
import { ConfirmDialog } from "../common/ConfirmDialog";

interface DocumentListProps {
  documents: Document[];
  onDocumentAdded?: (doc: Document) => void;
  onDocumentDeleted?: (docId: number) => void;
  procurementMasterId?: number;
  workflowId?: number;
  readOnly?: boolean;
}

const ACCEPTED_TYPES = ".pdf,.docx,.xlsx,.png,.jpg,.jpeg";

function getFileIcon(fileType: string | null) {
  switch (fileType?.toLowerCase()) {
    case "pdf":
      return <FileText className="h-4 w-4 text-red-500" />;
    case "docx":
    case "doc":
      return <FileText className="h-4 w-4 text-blue-500" />;
    case "xlsx":
    case "xls":
    case "csv":
      return <FileSpreadsheet className="h-4 w-4 text-green-500" />;
    case "png":
    case "jpg":
    case "jpeg":
      return <Image className="h-4 w-4 text-purple-500" />;
    default:
      return <File className="h-4 w-4 text-gray-500" />;
  }
}

function formatFileSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentList({
  documents,
  onDocumentAdded,
  onDocumentDeleted,
  procurementMasterId,
  workflowId,
  readOnly,
}: DocumentListProps) {
  const [uploading, setUploading] = useState(false);
  const [deleteDoc, setDeleteDoc] = useState<Document | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDownload = async (doc: Document) => {
    // Open blank tab immediately (in user-gesture context) to avoid popup blocker
    const newTab = window.open("about:blank", "_blank");
    try {
      const url = await documentService.getDownloadUrl(doc.id);
      if (newTab) newTab.location.href = url;
      else window.location.href = url;
    } catch {
      if (newTab) newTab.location.href = doc.file_url;
      else window.location.href = doc.file_url;
    }
  };

  const handleDelete = (doc: Document) => {
    setDeleteDoc(doc);
  };

  const confirmDelete = async () => {
    if (!deleteDoc) return;
    try {
      await documentService.delete(deleteDoc.id);
      onDocumentDeleted?.(deleteDoc.id);
    } catch (err) {
      console.error("Failed to delete document:", err);
    } finally {
      setDeleteDoc(null);
    }
  };

  const handleAddFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const MAX_FILE_SIZE_MB = 50;
    for (const file of Array.from(files)) {
      if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        alert(`File "${file.name}" exceeds ${MAX_FILE_SIZE_MB}MB limit. Please upload a smaller file.`);
        return;
      }
    }

    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        let uploaded: Document;
        if (procurementMasterId) {
          uploaded = await documentService.uploadAttachment(procurementMasterId, file);
        } else {
          uploaded = await documentService.upload(file, workflowId);
        }
        onDocumentAdded?.(uploaded);
      }
    } catch (err) {
      console.error("Failed to upload document:", err);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-gray-700">
          Documents ({documents.length})
        </h4>
        {!readOnly && (
          <button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Add Document"}
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          multiple
          onChange={handleAddFile}
          className="hidden"
        />
      </div>

      {documents.length === 0 ? (
        <p className="text-xs text-gray-400 italic">No documents uploaded yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between px-3 py-2 hover:bg-gray-50"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {getFileIcon(doc.file_type)}
                <div className="min-w-0 flex-1">
                  <button
                    onClick={() => handleDownload(doc)}
                    className="truncate text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline text-left max-w-full"
                    title="Open in new tab"
                  >
                    {doc.file_name}
                  </button>
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    {doc.file_size && <span>{formatFileSize(doc.file_size)}</span>}
                    {doc.document_type && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          doc.document_type === "AUTOFILL_SOURCE"
                            ? "bg-blue-50 text-blue-600"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {doc.document_type === "AUTOFILL_SOURCE" ? "Auto-fill" : "Attachment"}
                      </span>
                    )}
                    <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 ml-2">
                <button
                  onClick={() => handleDownload(doc)}
                  className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  title="Open in new tab"
                >
                  <ExternalLink className="h-4 w-4" />
                </button>
                {!readOnly && (
                  <button
                    onClick={() => handleDelete(doc)}
                    className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-500"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        isOpen={!!deleteDoc}
        title="Delete Document"
        message={`Are you sure you want to delete "${deleteDoc?.file_name}"?`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteDoc(null)}
      />
    </div>
  );
}
