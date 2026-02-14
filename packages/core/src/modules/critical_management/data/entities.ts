import {
  Entity,
  PrimaryKey,
  Property,
  Index,
  Enum,
  type OptionalProps,
} from '@mikro-orm/core'

/* ------------------------------------------------------------------ */
/*  Enums                                                             */
/* ------------------------------------------------------------------ */

export type CrisisSeverity = 'low' | 'medium' | 'high' | 'critical'
export type CrisisStatus = 'draft' | 'active' | 'monitoring' | 'resolved' | 'closed'
export type CrisisTaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'
export type CrisisTaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type CrisisGroupMemberRole = 'leader' | 'member' | 'observer'
export type CrisisDocumentType = 'report' | 'procedure' | 'map' | 'evidence' | 'other'
export type CrisisReportType = 'situation' | 'damage' | 'progress' | 'final'
export type CrisisMapMarkerType = 'incident' | 'resource' | 'hazard' | 'evacuation' | 'checkpoint'

/* ------------------------------------------------------------------ */
/*  CrisisEvent                                                       */
/* ------------------------------------------------------------------ */

@Entity({ tableName: 'crisis_events' })
@Index({ name: 'crisis_events_org_tenant_idx', properties: ['organizationId', 'tenantId'] })
@Index({ name: 'crisis_events_status_idx', properties: ['tenantId', 'organizationId', 'status'] })
export class CrisisEvent {
  [OptionalProps]?: 'isActive' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'severity' | 'status'

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ name: 'organization_id', type: 'uuid' })
  organizationId!: string

  @Property({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string

  @Property({ type: 'text' })
  title!: string

  @Property({ type: 'text', nullable: true })
  description?: string | null

  @Enum({ items: ['low', 'medium', 'high', 'critical'], type: 'text' })
  severity: CrisisSeverity = 'medium'

  @Enum({ items: ['draft', 'active', 'monitoring', 'resolved', 'closed'], type: 'text' })
  status: CrisisStatus = 'draft'

  @Property({ name: 'location_lat', type: 'double', nullable: true })
  locationLat?: number | null

  @Property({ name: 'location_lng', type: 'double', nullable: true })
  locationLng?: number | null

  @Property({ name: 'location_name', type: 'text', nullable: true })
  locationName?: string | null

  @Property({ name: 'start_date', type: Date, nullable: true })
  startDate?: Date | null

  @Property({ name: 'end_date', type: Date, nullable: true })
  endDate?: Date | null

  @Property({ name: 'commander_user_id', type: 'uuid', nullable: true })
  commanderUserId?: string | null

  @Property({ name: 'created_by_user_id', type: 'uuid', nullable: true })
  createdByUserId?: string | null

  @Property({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean = true

  @Property({ name: 'created_at', type: Date, onCreate: () => new Date() })
  createdAt: Date = new Date()

  @Property({ name: 'updated_at', type: Date, onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @Property({ name: 'deleted_at', type: Date, nullable: true })
  deletedAt?: Date | null
}

/* ------------------------------------------------------------------ */
/*  CrisisGroup                                                       */
/* ------------------------------------------------------------------ */

@Entity({ tableName: 'crisis_groups' })
@Index({ name: 'crisis_groups_org_tenant_idx', properties: ['organizationId', 'tenantId'] })
@Index({ name: 'crisis_groups_crisis_idx', properties: ['tenantId', 'crisisId'] })
export class CrisisGroup {
  [OptionalProps]?: 'isActive' | 'createdAt' | 'updatedAt' | 'deletedAt'

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ name: 'organization_id', type: 'uuid' })
  organizationId!: string

  @Property({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string

  @Property({ type: 'text' })
  name!: string

  @Property({ type: 'text', nullable: true })
  description?: string | null

  @Property({ name: 'crisis_id', type: 'uuid', nullable: true })
  crisisId?: string | null

  @Property({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean = true

  @Property({ name: 'created_at', type: Date, onCreate: () => new Date() })
  createdAt: Date = new Date()

  @Property({ name: 'updated_at', type: Date, onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @Property({ name: 'deleted_at', type: Date, nullable: true })
  deletedAt?: Date | null
}

/* ------------------------------------------------------------------ */
/*  CrisisGroupMember                                                 */
/* ------------------------------------------------------------------ */

@Entity({ tableName: 'crisis_group_members' })
@Index({ name: 'crisis_group_members_org_tenant_idx', properties: ['organizationId', 'tenantId'] })
@Index({ name: 'crisis_group_members_group_idx', properties: ['groupId', 'tenantId'] })
@Index({ name: 'crisis_group_members_user_idx', properties: ['userId', 'tenantId'] })
export class CrisisGroupMember {
  [OptionalProps]?: 'createdAt' | 'updatedAt' | 'role'

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ name: 'organization_id', type: 'uuid' })
  organizationId!: string

  @Property({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string

  @Property({ name: 'group_id', type: 'uuid' })
  groupId!: string

  @Property({ name: 'user_id', type: 'uuid' })
  userId!: string

  @Enum({ items: ['leader', 'member', 'observer'], type: 'text' })
  role: CrisisGroupMemberRole = 'member'

  @Property({ name: 'created_at', type: Date, onCreate: () => new Date() })
  createdAt: Date = new Date()

  @Property({ name: 'updated_at', type: Date, onUpdate: () => new Date() })
  updatedAt: Date = new Date()
}

/* ------------------------------------------------------------------ */
/*  CrisisTask                                                        */
/* ------------------------------------------------------------------ */

@Entity({ tableName: 'crisis_tasks' })
@Index({ name: 'crisis_tasks_org_tenant_idx', properties: ['organizationId', 'tenantId'] })
@Index({ name: 'crisis_tasks_crisis_idx', properties: ['tenantId', 'crisisId'] })
@Index({ name: 'crisis_tasks_assigned_idx', properties: ['tenantId', 'assignedToUserId'] })
export class CrisisTask {
  [OptionalProps]?: 'isActive' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'status' | 'priority'

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ name: 'organization_id', type: 'uuid' })
  organizationId!: string

  @Property({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string

  @Property({ type: 'text' })
  title!: string

  @Property({ type: 'text', nullable: true })
  description?: string | null

  @Enum({ items: ['pending', 'in_progress', 'completed', 'cancelled'], type: 'text' })
  status: CrisisTaskStatus = 'pending'

  @Enum({ items: ['low', 'medium', 'high', 'urgent'], type: 'text' })
  priority: CrisisTaskPriority = 'medium'

  @Property({ name: 'crisis_id', type: 'uuid', nullable: true })
  crisisId?: string | null

  @Property({ name: 'assigned_to_user_id', type: 'uuid', nullable: true })
  assignedToUserId?: string | null

  @Property({ name: 'due_date', type: Date, nullable: true })
  dueDate?: Date | null

  @Property({ name: 'completed_at', type: Date, nullable: true })
  completedAt?: Date | null

  @Property({ name: 'created_by_user_id', type: 'uuid', nullable: true })
  createdByUserId?: string | null

  @Property({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean = true

  @Property({ name: 'created_at', type: Date, onCreate: () => new Date() })
  createdAt: Date = new Date()

  @Property({ name: 'updated_at', type: Date, onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @Property({ name: 'deleted_at', type: Date, nullable: true })
  deletedAt?: Date | null
}

/* ------------------------------------------------------------------ */
/*  CrisisDocument                                                    */
/* ------------------------------------------------------------------ */

@Entity({ tableName: 'crisis_documents' })
@Index({ name: 'crisis_documents_org_tenant_idx', properties: ['organizationId', 'tenantId'] })
@Index({ name: 'crisis_documents_crisis_idx', properties: ['tenantId', 'crisisId'] })
export class CrisisDocument {
  [OptionalProps]?: 'isActive' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'documentType'

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ name: 'organization_id', type: 'uuid' })
  organizationId!: string

  @Property({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string

  @Property({ type: 'text' })
  title!: string

  @Property({ type: 'text', nullable: true })
  description?: string | null

  @Enum({ items: ['report', 'procedure', 'map', 'evidence', 'other'], type: 'text', name: 'document_type' })
  documentType: CrisisDocumentType = 'other'

  @Property({ name: 'file_url', type: 'text', nullable: true })
  fileUrl?: string | null

  @Property({ name: 'file_name', type: 'text', nullable: true })
  fileName?: string | null

  @Property({ name: 'file_size', type: 'integer', nullable: true })
  fileSize?: number | null

  @Property({ name: 'mime_type', type: 'text', nullable: true })
  mimeType?: string | null

  @Property({ name: 'crisis_id', type: 'uuid', nullable: true })
  crisisId?: string | null

  @Property({ name: 'uploaded_by_user_id', type: 'uuid', nullable: true })
  uploadedByUserId?: string | null

  @Property({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean = true

  @Property({ name: 'created_at', type: Date, onCreate: () => new Date() })
  createdAt: Date = new Date()

  @Property({ name: 'updated_at', type: Date, onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @Property({ name: 'deleted_at', type: Date, nullable: true })
  deletedAt?: Date | null
}

/* ------------------------------------------------------------------ */
/*  CrisisReport                                                      */
/* ------------------------------------------------------------------ */

@Entity({ tableName: 'crisis_reports' })
@Index({ name: 'crisis_reports_org_tenant_idx', properties: ['organizationId', 'tenantId'] })
@Index({ name: 'crisis_reports_crisis_idx', properties: ['tenantId', 'crisisId'] })
export class CrisisReport {
  [OptionalProps]?: 'isActive' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'reportType'

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ name: 'organization_id', type: 'uuid' })
  organizationId!: string

  @Property({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string

  @Property({ type: 'text' })
  title!: string

  @Property({ type: 'text', nullable: true })
  content?: string | null

  @Enum({ items: ['situation', 'damage', 'progress', 'final'], type: 'text', name: 'report_type' })
  reportType: CrisisReportType = 'situation'

  @Property({ name: 'crisis_id', type: 'uuid' })
  crisisId!: string

  @Property({ name: 'author_user_id', type: 'uuid', nullable: true })
  authorUserId?: string | null

  @Property({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean = true

  @Property({ name: 'created_at', type: Date, onCreate: () => new Date() })
  createdAt: Date = new Date()

  @Property({ name: 'updated_at', type: Date, onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @Property({ name: 'deleted_at', type: Date, nullable: true })
  deletedAt?: Date | null
}

/* ------------------------------------------------------------------ */
/*  CrisisMapMarker                                                   */
/* ------------------------------------------------------------------ */

@Entity({ tableName: 'crisis_map_markers' })
@Index({ name: 'crisis_map_markers_org_tenant_idx', properties: ['organizationId', 'tenantId'] })
@Index({ name: 'crisis_map_markers_crisis_idx', properties: ['tenantId', 'crisisId'] })
export class CrisisMapMarker {
  [OptionalProps]?: 'createdAt' | 'updatedAt' | 'deletedAt' | 'markerType'

  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string

  @Property({ name: 'organization_id', type: 'uuid' })
  organizationId!: string

  @Property({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string

  @Property({ name: 'crisis_id', type: 'uuid' })
  crisisId!: string

  @Property({ type: 'double' })
  latitude!: number

  @Property({ type: 'double' })
  longitude!: number

  @Property({ type: 'text' })
  label!: string

  @Property({ type: 'text', nullable: true })
  description?: string | null

  @Enum({ items: ['incident', 'resource', 'hazard', 'evacuation', 'checkpoint'], type: 'text', name: 'marker_type' })
  markerType: CrisisMapMarkerType = 'incident'

  @Property({ type: 'text', nullable: true })
  icon?: string | null

  @Property({ type: 'text', nullable: true })
  color?: string | null

  @Property({ name: 'created_at', type: Date, onCreate: () => new Date() })
  createdAt: Date = new Date()

  @Property({ name: 'updated_at', type: Date, onUpdate: () => new Date() })
  updatedAt: Date = new Date()

  @Property({ name: 'deleted_at', type: Date, nullable: true })
  deletedAt?: Date | null
}
