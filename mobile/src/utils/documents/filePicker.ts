import * as DocumentPicker from 'expo-document-picker';

export interface PickedDocument {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
}

export async function pickDocumentFile(): Promise<PickedDocument | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  return {
    uri: asset.uri,
    name: asset.name || `document_${Date.now()}`,
    mimeType: asset.mimeType || 'application/octet-stream',
    size: asset.size ?? 0,
  };
}
