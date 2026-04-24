import { Trash2 } from "lucide-react";
import { type Document } from "../../types/document";
import { formatDate } from "../../utils/helpers";

interface DocumentViewerProps {
  documents: Document[];
  onDelete?: (id: number) => void;
}

export function DocumentViewer({ documents, onDelete }: DocumentViewerProps) {
  if (documents.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-gray-500">
        No documents uploaded yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg bg-white border border-gray-200">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-gray-200 text-xs uppercase text-gray-500">
          <tr>
            <th className="px-4 py-3">File Name</th>
            <th className="px-4 py-3">Upload Date</th>
            {onDelete && <th className="px-4 py-3 text-right">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {documents.map((doc) => (
            <tr key={doc.id} className="hover:bg-gray-50">
              <td className="px-4 py-3">
                <a
                  href={doc.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  {doc.file_name}
                </a>
              </td>
              <td className="px-4 py-3 text-gray-600">
                {formatDate(doc.created_at)}
              </td>
              {onDelete && (
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => onDelete(doc.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors"
                    aria-label={`Delete ${doc.file_name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
