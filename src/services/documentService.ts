import api from "./api";
import { Document, DocumentExtractResult, ProcurementFieldsResult } from "../types/document";

export const documentService = {
  upload: (
    file: File,
    workflowId?: number,
    taskId?: number,
    procurementMasterId?: number,
    documentType?: string,
  ) => {
    const formData = new FormData();
    formData.append("file", file);
    if (workflowId) formData.append("workflow_id", String(workflowId));
    if (taskId) formData.append("task_id", String(taskId));
    if (procurementMasterId) formData.append("procurement_master_id", String(procurementMasterId));
    if (documentType) formData.append("document_type", documentType);
    return api
      .post<Document>("/documents/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },

  uploadAttachment: (procurementMasterId: number, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("procurement_master_id", String(procurementMasterId));
    return api
      .post<Document>("/documents/upload-attachment", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },

  extract: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return api
      .post<DocumentExtractResult>("/documents/extract", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },

  extractMultiple: (files: File[]) => {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    return api
      .post<ProcurementFieldsResult>("/documents/extract-multiple", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },

  getByWorkflow: (workflowId: number) =>
    api.get<Document[]>(`/documents/workflow/${workflowId}`).then((r) => r.data),

  getByProcurement: (procurementMasterId: number) =>
    api.get<Document[]>(`/documents/procurement/${procurementMasterId}`).then((r) => r.data),

  getDownloadUrl: (documentId: number) =>
    api.get<{ download_url: string }>(`/documents/${documentId}/download`).then((r) => r.data.download_url),

  delete: (id: number) =>
    api.delete<Document>(`/documents/${id}`).then((r) => r.data),
};
