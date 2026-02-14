import type { CommandHandler } from '@open-mercato/shared/lib/commands'
import { registerCommand } from '@open-mercato/shared/lib/commands'
import type { EntityManager } from '@mikro-orm/postgresql'
import { CrudHttpError } from '@open-mercato/shared/lib/crud/errors'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { findOneWithDecryption } from '@open-mercato/shared/lib/encryption/find'
import { emitCrudSideEffects, emitCrudUndoSideEffects, parseWithCustomFields } from '@open-mercato/shared/lib/commands/helpers'
import type { DataEngine } from '@open-mercato/shared/lib/data/engine'
import { CrisisMapMarker } from '../data/entities'
import {
  crisisMapMarkerCreateSchema,
  crisisMapMarkerUpdateSchema,
  type CrisisMapMarkerCreateInput,
  type CrisisMapMarkerUpdateInput,
} from '../data/validators'
import { ensureOrganizationScope, ensureTenantScope, extractUndoPayload } from './shared'

type MarkerSnapshot = {
  id: string
  tenantId: string
  organizationId: string
  crisisId: string
  latitude: number
  longitude: number
  label: string
  description: string | null
  markerType: string
  icon: string | null
  color: string | null
  deletedAt: string | null
}

type MarkerUndoPayload = {
  before?: MarkerSnapshot | null
  after?: MarkerSnapshot | null
}

async function loadMarkerSnapshot(em: EntityManager, id: string): Promise<MarkerSnapshot | null> {
  const record = await findOneWithDecryption(em, CrisisMapMarker, { id }, undefined, { tenantId: null, organizationId: null })
  if (!record) return null
  return {
    id: record.id,
    tenantId: record.tenantId,
    organizationId: record.organizationId,
    crisisId: record.crisisId,
    latitude: record.latitude,
    longitude: record.longitude,
    label: record.label,
    description: record.description ?? null,
    markerType: record.markerType,
    icon: record.icon ?? null,
    color: record.color ?? null,
    deletedAt: record.deletedAt ? record.deletedAt.toISOString() : null,
  }
}

const createMapMarkerCommand: CommandHandler<CrisisMapMarkerCreateInput, { markerId: string }> = {
  id: 'critical_management.map_markers.create',
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisMapMarkerCreateSchema, input)
    ensureTenantScope(ctx, parsed.tenantId)
    ensureOrganizationScope(ctx, parsed.organizationId)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const now = new Date()
    const record = em.create(CrisisMapMarker, {
      tenantId: parsed.tenantId,
      organizationId: parsed.organizationId,
      crisisId: parsed.crisisId,
      latitude: parsed.latitude,
      longitude: parsed.longitude,
      label: parsed.label,
      description: parsed.description ?? null,
      markerType: parsed.markerType ?? 'incident',
      icon: parsed.icon ?? null,
      color: parsed.color ?? null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })
    em.persist(record)
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'created', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
    })
    return { markerId: record.id }
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadMarkerSnapshot(em, result.markerId)
    if (!snapshot) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.mapMarkers.create', 'Create map marker'),
      resourceKind: 'critical_management.mapMarker',
      resourceId: snapshot.id,
      tenantId: snapshot.tenantId,
      organizationId: snapshot.organizationId,
      snapshotAfter: snapshot,
      payload: { undo: { after: snapshot } satisfies MarkerUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<MarkerUndoPayload>(logEntry)
    const after = payload?.after
    if (!after) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await em.findOne(CrisisMapMarker, { id: after.id })
    if (record) {
      record.deletedAt = new Date()
      record.updatedAt = new Date()
      await em.flush()
      const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
      await emitCrudUndoSideEffects({
        dataEngine, action: 'deleted', entity: record,
        identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      })
    }
  },
}

const updateMapMarkerCommand: CommandHandler<CrisisMapMarkerUpdateInput, { markerId: string }> = {
  id: 'critical_management.map_markers.update',
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisMapMarkerUpdateSchema, input)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisMapMarker, { id: parsed.id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Map marker not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    if (parsed.latitude !== undefined) record.latitude = parsed.latitude
    if (parsed.longitude !== undefined) record.longitude = parsed.longitude
    if (parsed.label !== undefined) record.label = parsed.label
    if (parsed.description !== undefined) record.description = parsed.description ?? null
    if (parsed.markerType !== undefined) record.markerType = parsed.markerType
    if (parsed.icon !== undefined) record.icon = parsed.icon ?? null
    if (parsed.color !== undefined) record.color = parsed.color ?? null
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'updated', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
    })
    return { markerId: record.id }
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadMarkerSnapshot(em, result.markerId)
    if (!snapshot) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.mapMarkers.update', 'Update map marker'),
      resourceKind: 'critical_management.mapMarker',
      resourceId: snapshot.id,
      tenantId: snapshot.tenantId,
      organizationId: snapshot.organizationId,
      snapshotAfter: snapshot,
    }
  },
}

const deleteMapMarkerCommand: CommandHandler<{ id?: string }, { markerId: string }> = {
  id: 'critical_management.map_markers.delete',
  async execute(input, ctx) {
    const id = input?.id
    if (!id) throw new CrudHttpError(400, { error: 'Marker id is required.' })
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisMapMarker, { id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Map marker not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    record.deletedAt = new Date()
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'deleted', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
    })
    return { markerId: record.id }
  },
  buildLog: async ({ result }) => {
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.mapMarkers.delete', 'Delete map marker'),
      resourceKind: 'critical_management.mapMarker',
      resourceId: result.markerId,
      tenantId: '',
      organizationId: '',
    }
  },
}

registerCommand(createMapMarkerCommand)
registerCommand(updateMapMarkerCommand)
registerCommand(deleteMapMarkerCommand)
