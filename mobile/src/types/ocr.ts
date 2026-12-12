/** What an image holds: a catalog number, or free text (album title, artist name). */
export type OcrKind = 'catno' | 'text';

export interface TextBlock {
  text: string;
  confidence: number;
}

export interface OCRResponse {
  blocks: TextBlock[];
  raw_text: string;
}
