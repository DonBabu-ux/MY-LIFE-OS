import { z } from 'zod';

export const officeDocumentKindSchema = z.enum([
  'document',
  'spreadsheet',
  'presentation',
  'pdf',
  'image',
  'audio',
  'transcript',
  'scan',
  'ai_generated',
]);

export const officeDocumentSchema = z.object({
  id: z.string().uuid().or(z.string().min(1)),
  title: z.string().min(1),
  kind: officeDocumentKindSchema,
  mime: z.string().min(1),
  path: z.string().min(1),
  extension: z.string().nullable().optional(),
  folder_id: z.string().nullable().optional(),
  size_bytes: z.number().int().nonnegative().default(0),
  page_count: z.number().int().nonnegative().default(0),
  document_version: z.number().int().positive().default(1),
  is_favorite: z.boolean().default(false),
  trashed_at: z.string().nullable().optional(),
  source_kind: z.string().nullable().optional(),
  source_id: z.string().nullable().optional(),
  metadata: z.record(z.unknown()).default({}),
  sync_state: z.string().optional(),
  version: z.number().int().positive().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  deleted_at: z.string().nullable().optional(),
});

export const createOfficeDocumentSchema = officeDocumentSchema.omit({
  id: true,
  sync_state: true,
  version: true,
  created_at: true,
  updated_at: true,
  deleted_at: true,
});

export type OfficeDocumentInput = z.infer<typeof createOfficeDocumentSchema>;
