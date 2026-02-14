import { z } from 'zod'

const uuid = () => z.string().uuid()

const scopedSchema = z.object({
  organizationId: uuid(),
  tenantId: uuid(),
})

/* ------------------------------------------------------------------ */
/*  Crisis Event                                                      */
/* ------------------------------------------------------------------ */

export const crisisEventCreateSchema = scopedSchema.extend({
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(8000).optional().nullable(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  status: z.enum(['draft', 'active', 'monitoring', 'resolved', 'closed']).optional(),
  locationLat: z.coerce.number().min(-90).max(90).optional().nullable(),
  locationLng: z.coerce.number().min(-180).max(180).optional().nullable(),
  locationName: z.string().trim().max(500).optional().nullable(),
  startDate: z.coerce.date().optional().nullable(),
  endDate: z.coerce.date().optional().nullable(),
  commanderUserId: uuid().optional().nullable(),
  createdByUserId: uuid().optional().nullable(),
})

export const crisisEventUpdateSchema = z
  .object({ id: uuid() })
  .merge(crisisEventCreateSchema.partial())

export type CrisisEventCreateInput = z.infer<typeof crisisEventCreateSchema>
export type CrisisEventUpdateInput = z.infer<typeof crisisEventUpdateSchema>

/* ------------------------------------------------------------------ */
/*  Crisis Group                                                      */
/* ------------------------------------------------------------------ */

export const crisisGroupCreateSchema = scopedSchema.extend({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).optional().nullable(),
  crisisId: uuid().optional().nullable(),
})

export const crisisGroupUpdateSchema = z
  .object({ id: uuid() })
  .merge(crisisGroupCreateSchema.partial())

export type CrisisGroupCreateInput = z.infer<typeof crisisGroupCreateSchema>
export type CrisisGroupUpdateInput = z.infer<typeof crisisGroupUpdateSchema>

/* ------------------------------------------------------------------ */
/*  Crisis Group Member                                               */
/* ------------------------------------------------------------------ */

export const crisisGroupMemberCreateSchema = scopedSchema.extend({
  groupId: uuid(),
  userId: uuid(),
  role: z.enum(['leader', 'member', 'observer']).optional(),
})

export const crisisGroupMemberUpdateSchema = z
  .object({ id: uuid() })
  .merge(crisisGroupMemberCreateSchema.partial())

export type CrisisGroupMemberCreateInput = z.infer<typeof crisisGroupMemberCreateSchema>
export type CrisisGroupMemberUpdateInput = z.infer<typeof crisisGroupMemberUpdateSchema>

/* ------------------------------------------------------------------ */
/*  Crisis Task                                                       */
/* ------------------------------------------------------------------ */

export const crisisTaskCreateSchema = scopedSchema.extend({
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(8000).optional().nullable(),
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  crisisId: uuid().optional().nullable(),
  assignedToUserId: uuid().optional().nullable(),
  dueDate: z.coerce.date().optional().nullable(),
  createdByUserId: uuid().optional().nullable(),
})

export const crisisTaskUpdateSchema = z
  .object({ id: uuid() })
  .merge(crisisTaskCreateSchema.partial())

export type CrisisTaskCreateInput = z.infer<typeof crisisTaskCreateSchema>
export type CrisisTaskUpdateInput = z.infer<typeof crisisTaskUpdateSchema>

/* ------------------------------------------------------------------ */
/*  Crisis Document                                                   */
/* ------------------------------------------------------------------ */

export const crisisDocumentCreateSchema = scopedSchema.extend({
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(4000).optional().nullable(),
  documentType: z.enum(['report', 'procedure', 'map', 'evidence', 'other']).optional(),
  fileUrl: z.string().trim().max(2000).optional().nullable(),
  fileName: z.string().trim().max(500).optional().nullable(),
  fileSize: z.coerce.number().int().min(0).optional().nullable(),
  mimeType: z.string().trim().max(200).optional().nullable(),
  crisisId: uuid().optional().nullable(),
  uploadedByUserId: uuid().optional().nullable(),
})

export const crisisDocumentUpdateSchema = z
  .object({ id: uuid() })
  .merge(crisisDocumentCreateSchema.partial())

export type CrisisDocumentCreateInput = z.infer<typeof crisisDocumentCreateSchema>
export type CrisisDocumentUpdateInput = z.infer<typeof crisisDocumentUpdateSchema>

/* ------------------------------------------------------------------ */
/*  Crisis Report                                                     */
/* ------------------------------------------------------------------ */

export const crisisReportCreateSchema = scopedSchema.extend({
  title: z.string().trim().min(1).max(300),
  content: z.string().trim().max(50000).optional().nullable(),
  reportType: z.enum(['situation', 'damage', 'progress', 'final']).optional(),
  crisisId: uuid(),
  authorUserId: uuid().optional().nullable(),
})

export const crisisReportUpdateSchema = z
  .object({ id: uuid() })
  .merge(crisisReportCreateSchema.partial())

export type CrisisReportCreateInput = z.infer<typeof crisisReportCreateSchema>
export type CrisisReportUpdateInput = z.infer<typeof crisisReportUpdateSchema>

/* ------------------------------------------------------------------ */
/*  Crisis Map Marker                                                 */
/* ------------------------------------------------------------------ */

export const crisisMapMarkerCreateSchema = scopedSchema.extend({
  crisisId: uuid(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  label: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).optional().nullable(),
  markerType: z.enum(['incident', 'resource', 'hazard', 'evacuation', 'checkpoint']).optional(),
  icon: z.string().trim().max(100).optional().nullable(),
  color: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{6})$/)
    .optional()
    .nullable(),
})

export const crisisMapMarkerUpdateSchema = z
  .object({ id: uuid() })
  .merge(crisisMapMarkerCreateSchema.partial())

export type CrisisMapMarkerCreateInput = z.infer<typeof crisisMapMarkerCreateSchema>
export type CrisisMapMarkerUpdateInput = z.infer<typeof crisisMapMarkerUpdateSchema>
