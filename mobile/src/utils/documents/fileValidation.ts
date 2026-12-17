import { PickedDocument } from './filePicker';

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB (matches server UPLOAD_MAX_BYTES)

const ALLOWED_EXTENSIONS = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx',
  'txt', 'png', 'jpg', 'jpeg', 'webp', 'zip',
]);

export function validateDocumentFile(file: PickedDocument | null): string | null {
  if (!file) {
    return 'Please select a file to upload.';
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
    return `Unsupported file type (.${ext}). Allowed: PDF, Office docs, images, CSV, TXT, ZIP.`;
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return 'File size exceeds the 25 MB limit.';
  }

  return null;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
