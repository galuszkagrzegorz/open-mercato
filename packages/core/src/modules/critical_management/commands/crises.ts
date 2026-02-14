import type { CommandHandler } from '@open-mercato/shared/lib/commands'
import { registerCommand } from '@open-mercato/shared/lib/commands'
import type { EntityManager } from '@mikro-orm/postgresql'
import { CrudHttpError } from '@open-mercato/shared/lib/crud/errors'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { findOneWithDecryption } from '@open-mercato/shared/lib/encryption/find'
import { buildChanges, emitCrudSideEffects, emitCrudUndoSideEffects, parseWithCustomFields, setCustomFieldsIfAny } from '@open-mercato/shared/lib/commands/helpers'
import { buildCustomFieldResetMap, diffCustomFieldChanges, loadCustomFieldSnapshot, type CustomFieldSnapshot } from '@open-mercato/shared/lib/commands/customFieldSnapshots'
import type { DataEngine } from '@open-mercato/shared/lib/data/engine'
import type { CrudIndexerConfig } from '@open-mercato/shared/lib/crud/types'
import { CrisisEvent } from '../data/entities'
import {
  crisisEventCreateSchema,
  crisisEventUpdateSchema,
  type CrisisEventCreateInput,
  type CrisisEventUpdateInput,
} from '../data/validators'
import { ensureOrganizationScope, ensureTenantScope, extractUndoPayload } from './shared'
import { E } from '#generated/entities.ids.generated'

const crisisIndexer: CrudIndexerConfig<CrisisEvent> = {
  entityType: E.critical_management?.crisis_event ?? 'critical_management:crisis_event',
}

type CrisisSnapshot = {
  id: string
  tenantId: string
  organizationId: string
  title: string
  description: string | null
  severity: string
  status: string
  locationLat: number | null
  locationLng: number | null
  locationName: string | null
  startDate: string | null
  endDate: string | null
  commanderUserId: string | null
  createdByUserId: string | null
  deletedAt: string | null
  custom?: CustomFieldSnapshot
}

type CrisisUndoPayload = {
  before?: CrisisSnapshot | null
  after?: CrisisSnapshot | null
}

async function loadCrisisSnapshot(em: EntityManager, id: string): Promise<CrisisSnapshot | null> {
  const record = await findOneWithDecryption(
    em,
    CrisisEvent,
    { id },
    undefined,
    { tenantId: null, organizationId: null },
  )
  if (!record) return null
  const entityId = E.critical_management?.crisis_event ?? 'critical_management:crisis_event'
  const custom = await loadCustomFieldSnapshot(em, {
    entityId,
    recordId: record.id,
    tenantId: record.tenantId,
    organizationId: record.organizationId,
  })
  return {
    id: record.id,
    tenantId: record.tenantId,
    organizationId: record.organizationId,
    title: record.title,
    description: record.description ?? null,
    severity: record.severity,
    status: record.status,
    locationLat: record.locationLat ?? null,
    locationLng: record.locationLng ?? null,
    locationName: record.locationName ?? null,
    startDate: record.startDate ? record.startDate.toISOString() : null,
    endDate: record.endDate ? record.endDate.toISOString() : null,
    commanderUserId: record.commanderUserId ?? null,
    createdByUserId: record.createdByUserId ?? null,
    deletedAt: record.deletedAt ? record.deletedAt.toISOString() : null,
    custom,
  }
}

const createCrisisCommand: CommandHandler<CrisisEventCreateInput, { crisisId: string }> = {
  id: 'critical_management.crises.create',
  async execute(input, ctx) {
    const { parsed, custom } = parseWithCustomFields(crisisEventCreateSchema, input)
    ensureTenantScope(ctx, parsed.tenantId)
    ensureOrganizationScope(ctx, parsed.organizationId)

    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const now = new Date()
    const record = em.create(CrisisEvent, {
      tenantId: parsed.tenantId,
      organizationId: parsed.organizationId,
      title: parsed.title,
      description: parsed.description ?? null,
      severity: parsed.severity ?? 'medium',
      status: parsed.status ?? 'draft',
      locationLat: parsed.locationLat ?? null,
      locationLng: parsed.locationLng ?? null,
      locationName: parsed.locationName ?? null,
      startDate: parsed.startDate ?? null,
      endDate: parsed.endDate ?? null,
      commanderUserId: parsed.commanderUserId ?? null,
      createdByUserId: parsed.createdByUserId ?? ctx.auth?.userId ?? null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })
    em.persist(record)
    await em.flush()

    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    const entityId = E.critical_management?.crisis_event ?? 'critical_management:crisis_event'
    await setCustomFieldsIfAny({
      dataEngine,
      entityId,
      recordId: record.id,
      tenantId: record.tenantId,
      organizationId: record.organizationId,
      values: custom,
    })
    await emitCrudSideEffects({
      dataEngine,
      action: 'created',
      entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: crisisIndexer,
    })
    return { crisisId: record.id }
  },
  captureAfter: async (_input, result, ctx) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    return await loadCrisisSnapshot(em, result.crisisId)
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadCrisisSnapshot(em, result.crisisId)
    if (!snapshot) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.crises.create', 'Create crisis event'),
      resourceKind: 'critical_management.crisis',
      resourceId: snapshot.id,
      tenantId: snapshot.tenantId,
      organizationId: snapshot.organizationId,
      snapshotAfter: snapshot,
      payload: { undo: { after: snapshot } satisfies CrisisUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<CrisisUndoPayload>(logEntry)
    const after = payload?.after
    if (!after) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await em.findOne(CrisisEvent, { id: after.id })
    if (record) {
      record.deletedAt = new Date()
      record.updatedAt = new Date()
      await em.flush()
      const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
      await emitCrudUndoSideEffects({
        dataEngine,
        action: 'deleted',
        entity: record,
        identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
        indexer: crisisIndexer,
      })
    }
  },
}

const updateCrisisCommand: CommandHandler<CrisisEventUpdateInput, { crisisId: string }> = {
  id: 'critical_management.crises.update',
  async prepare(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisEventUpdateSchema, input)
    const em = ctx.container.resolve('em') as EntityManager
    const snapshot = await loadCrisisSnapshot(em, parsed.id)
    if (!snapshot) return {}
    return { before: snapshot }
  },
  async execute(input, ctx) {
    const { parsed, custom } = parseWithCustomFields(crisisEventUpdateSchema, input)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(
      em,
      CrisisEvent,
      { id: parsed.id, deletedAt: null },
      undefined,
      { tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null },
    )
    if (!record) throw new CrudHttpError(404, { error: 'Crisis event not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)

    if (parsed.title !== undefined) record.title = parsed.title
    if (parsed.description !== undefined) record.description = parsed.description ?? null
    if (parsed.severity !== undefined) record.severity = parsed.severity
    if (parsed.status !== undefined) record.status = parsed.status
    if (parsed.locationLat !== undefined) record.locationLat = parsed.locationLat ?? null
    if (parsed.locationLng !== undefined) record.locationLng = parsed.locationLng ?? null
    if (parsed.locationName !== undefined) record.locationName = parsed.locationName ?? null
    if (parsed.startDate !== undefined) record.startDate = parsed.startDate ?? null
    if (parsed.endDate !== undefined) record.endDate = parsed.endDate ?? null
    if (parsed.commanderUserId !== undefined) record.commanderUserId = parsed.commanderUserId ?? null
    record.updatedAt = new Date()
    await em.flush()

    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    const entityId = E.critical_management?.crisis_event ?? 'critical_management:crisis_event'
    await setCustomFieldsIfAny({
      dataEngine,
      entityId,
      recordId: record.id,
      tenantId: record.tenantId,
      organizationId: record.organizationId,
      values: custom,
    })
    await emitCrudSideEffects({
      dataEngine,
      action: 'updated',
      entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: crisisIndexer,
    })
    return { crisisId: record.id }
  },
  buildLog: async ({ snapshots, ctx }) => {
    const before = snapshots.before as CrisisSnapshot | undefined
    if (!before) return null
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const after = await loadCrisisSnapshot(em, before.id)
    if (!after) return null
    const changes = buildChanges(
      before as unknown as Record<string, unknown>,
      after as unknown as Record<string, unknown>,
      ['title', 'description', 'severity', 'status', 'locationName', 'startDate', 'endDate', 'commanderUserId'],
    )
    const customChanges = diffCustomFieldChanges(before.custom, after.custom)
    if (Object.keys(customChanges).length) {
      changes.customFields = { from: before.custom ?? null, to: after.custom ?? null }
    }
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.crises.update', 'Update crisis event'),
      resourceKind: 'critical_management.crisis',
      resourceId: before.id,
      tenantId: before.tenantId,
      organizationId: before.organizationId,
      snapshotBefore: before,
      snapshotAfter: after,
      changes,
      payload: { undo: { before, after } satisfies CrisisUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<CrisisUndoPayload>(logEntry)
    const before = payload?.before ?? (logEntry?.snapshotBefore as CrisisSnapshot | null | undefined)
    if (!before) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await em.findOne(CrisisEvent, { id: before.id })
    if (!record) return
    record.title = before.title
    record.description = before.description ?? null
    record.severity = before.severity as CrisisEvent['severity']
    record.status = before.status as CrisisEvent['status']
    record.locationLat = before.locationLat ?? null
    record.locationLng = before.locationLng ?? null
    record.locationName = before.locationName ?? null
    record.startDate = before.startDate ? new Date(before.startDate) : null
    record.endDate = before.endDate ? new Date(before.endDate) : null
    record.commanderUserId = before.commanderUserId ?? null
    record.deletedAt = before.deletedAt ? new Date(before.deletedAt) : null
    record.updatedAt = new Date()
    await em.flush()

    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    const afterSnapshot = payload?.after ?? (logEntry?.snapshotAfter as CrisisSnapshot | null | undefined)
    if (before.custom || afterSnapshot?.custom) {
      const entityId = E.critical_management?.crisis_event ?? 'critical_management:crisis_event'
      const reset = buildCustomFieldResetMap(before.custom, afterSnapshot?.custom)
      await setCustomFieldsIfAny({
        dataEngine,
        entityId,
        recordId: record.id,
        tenantId: record.tenantId,
        organizationId: record.organizationId,
        values: reset,
      })
    }
    await emitCrudUndoSideEffects({
      dataEngine,
      action: 'updated',
      entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: crisisIndexer,
    })
  },
}

const deleteCrisisCommand: CommandHandler<{ id?: string }, { crisisId: string }> = {
  id: 'critical_management.crises.delete',
  async prepare(input, ctx) {
    const id = input?.id
    if (!id) throw new CrudHttpError(400, { error: 'Crisis event id is required.' })
    const em = ctx.container.resolve('em') as EntityManager
    const snapshot = await loadCrisisSnapshot(em, id)
    if (!snapshot) return {}
    return { before: snapshot }
  },
  async execute(input, ctx) {
    const id = input?.id
    if (!id) throw new CrudHttpError(400, { error: 'Crisis event id is required.' })
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(
      em,
      CrisisEvent,
      { id, deletedAt: null },
      undefined,
      { tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null },
    )
    if (!record) throw new CrudHttpError(404, { error: 'Crisis event not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)

    record.deletedAt = new Date()
    record.updatedAt = new Date()
    await em.flush()

    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine,
      action: 'deleted',
      entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: crisisIndexer,
    })
    return { crisisId: record.id }
  },
  buildLog: async ({ snapshots }) => {
    const before = snapshots.before as CrisisSnapshot | undefined
    if (!before) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.crises.delete', 'Delete crisis event'),
      resourceKind: 'critical_management.crisis',
      resourceId: before.id,
      tenantId: before.tenantId,
      organizationId: before.organizationId,
      snapshotBefore: before,
      payload: { undo: { before } satisfies CrisisUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<CrisisUndoPayload>(logEntry)
    const before = payload?.before ?? (logEntry?.snapshotBefore as CrisisSnapshot | null | undefined)
    if (!before) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    let record = await em.findOne(CrisisEvent, { id: before.id })
    if (!record) {
      record = em.create(CrisisEvent, {
        id: before.id,
        tenantId: before.tenantId,
        organizationId: before.organizationId,
        title: before.title,
        description: before.description ?? null,
        severity: before.severity as CrisisEvent['severity'],
        status: before.status as CrisisEvent['status'],
        locationLat: before.locationLat ?? null,
        locationLng: before.locationLng ?? null,
        locationName: before.locationName ?? null,
        startDate: before.startDate ? new Date(before.startDate) : null,
        endDate: before.endDate ? new Date(before.endDate) : null,
        commanderUserId: before.commanderUserId ?? null,
        createdByUserId: before.createdByUserId ?? null,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      em.persist(record)
    } else {
      record.title = before.title
      record.description = before.description ?? null
      record.severity = before.severity as CrisisEvent['severity']
      record.status = before.status as CrisisEvent['status']
      record.deletedAt = null
      record.updatedAt = new Date()
    }
    await em.flush()

    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    if (before.custom) {
      const entityId = E.critical_management?.crisis_event ?? 'critical_management:crisis_event'
      const reset = buildCustomFieldResetMap(before.custom, undefined)
      await setCustomFieldsIfAny({
        dataEngine,
        entityId,
        recordId: record.id,
        tenantId: record.tenantId,
        organizationId: record.organizationId,
        values: reset,
      })
    }
    await emitCrudUndoSideEffects({
      dataEngine,
      action: 'created',
      entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: crisisIndexer,
    })
  },
}

registerCommand(createCrisisCommand)
registerCommand(updateCrisisCommand)
registerCommand(deleteCrisisCommand)
