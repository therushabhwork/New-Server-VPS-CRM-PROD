import apiClient from '../../api/client';
import { PickedDocument } from './filePicker';

export interface UploadAttachmentParams {
  file: PickedDocument;
  entityType: 'lead' | 'account' | 'deal';
  entityId: string | number;
}

export async function uploadEntityAttachment({
  file,
  entityType,
  entityId,
}: UploadAttachmentParams) {
  const formData = new FormData();
  formData.append('entityType', entityType);
  formData.append('entityId', String(entityId));
  formData.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.mimeType || 'application/octet-stream',
  } as any);

  const response = await apiClient.post('/attachments', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}
