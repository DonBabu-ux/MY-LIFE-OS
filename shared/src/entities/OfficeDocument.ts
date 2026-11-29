import { SyncableEntity } from './Common';

export type OfficeDocumentKind =
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'pdf'
  | 'image'
  | 'audio'
  | 'transcript'
  | 'scan'
  | 'ai_generated';

export interface OfficeDocument extends SyncableEntity {
  title: string;
  kind: OfficeDocumentKind;
  mime: string;
  path: string;
  extension?: string | null;
  folder_id?: string | null;
  size_bytes: number;
  page_count: number;
  document_version: number;
  is_favorite: boolean;
  trashed_at?: string | null;
  source_kind?: string | null;
  source_id?: string | null;
  metadata?: Record<string, unknown>;
}
