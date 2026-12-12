import { File } from 'expo-file-system';

import { apiRequest } from './api';
import { OCRResponse, OcrKind } from '../types/ocr';

/**
 * Upload a captured image to the backend OCR endpoint.
 * @param imageUri - local file URI from expo-camera / expo-image-picker
 * @param kind - 'catno' ranks catalog-number-shaped text first; 'text' reads a title or name
 */
export async function extractTextFromImage(
  imageUri: string,
  kind: OcrKind = 'catno',
): Promise<OCRResponse> {
  const formData = new FormData();
  formData.append('file', new File(imageUri));

  // Do NOT set Content-Type manually — fetch sets multipart boundary automatically
  return apiRequest<OCRResponse>(`/ocr/extract?kind=${kind}`, 'OCR request', {
    method: 'POST',
    body: formData,
  });
}
