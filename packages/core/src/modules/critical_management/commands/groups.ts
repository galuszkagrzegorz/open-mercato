import type { CommandHandler } from '@open-mercato/shared/lib/commands'
import { registerCommand } from '@open-mercato/shared/lib/commands'
import type { EntityManager } from '@mikro-orm/postgresql'
import { CrudHttpError } from '@open-mercato/shared/lib/crud/errors'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { findOneWithDecryption } from '@open-mercato/shared/lib/encryption/find'
import { emitCrudSideEffects, emitCrudUndoSideEffects, parseWithCustomFields } from '@open-mercato/shared/lib/commands/helpers'
import type { DataEngine } from '@open-mercato/shared/lib/data/engine'
import type { CrudIndexerConfig } from '@open-mercato/shared/lib/crud/types'
import { CrisisGroup } from '../data/entities'
import {
  crisisGroupCreateSchema,
  crisisGroupUpdateSchema,
  type CrisisGroupCreateInput,
  type CrisisGroupUpdateInput,
} from '../data/validators'
import { ensureOrganizationScope, ensureTenantScope, extractUndoPayload } from './shared'
import { E } from '#generated/entities.ids.generated'

const groupIndexer: CrudIndexerConfig<CrisisGroup> = {
  entityType: E.critical_management?.crisis_group ?? 'critical_management:crisis_group',
}

type GroupSnapshot = {
  id: string
  tenantId: string
  organizationId: string
  name: string
  description: string | null
  crisisId: string | null
  deletedAt: string | null
}

type GroupUndoPayload = {
  before?: GroupSnapshot | null
  after?: GroupSnapshot | null
}

async function loadGroupSnapshot(em: EntityManager, id: string): Promise<GroupSnapshot | null> {
  const record = await findOneWithDecryption(em, CrisisGroup, { id }, undefined, { tenantId: null, organizationId: null })
  if (!record) return null
  return {
    id: record.id,
    tenantId: record.tenantId,
    organizationId: record.organizationId,
    name: record.name,
    description: record.description ?? null,
    crisisId: record.crisisId ?? null,
    deletedAt: record.deletedAt ? record.deletedAt.toISOString() : null,
  }
}

const createGroupCommand: CommandHandler<CrisisGroupCreateInput, { groupId: string }> = {
  id: 'critical_management.groups.create',
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisGroupCreateSchema, input)
    ensureTenantScope(ctx, parsed.tenantId)
    ensureOrganizationScope(ctx, parsed.organizationId)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const now = new Date()
    const record = em.create(CrisisGroup, {
      tenantId: parsed.tenantId,
      organizationId: parsed.organizationId,
      name: parsed.name,
      description: parsed.description ?? null,
      crisisId: parsed.crisisId ?? null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })
    em.persist(record)
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine,
      action: 'created',
      entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: groupIndexer,
    })
    return { groupId: record.id }
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadGroupSnapshot(em, result.groupId)
    if (!snapshot) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.groups.create', 'Create crisis group'),
      resourceKind: 'critical_management.group',
      resourceId: snapshot.id,
      tenantId: snapshot.tenantId,
      organizationId: snapshot.organizationId,
      snapshotAfter: snapshot,
      payload: { undo: { after: snapshot } satisfies GroupUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<GroupUndoPayload>(logEntry)
    const after = payload?.after
    if (!after) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await em.findOne(CrisisGroup, { id: after.id })
    if (record) {
      record.deletedAt = new Date()
      record.updatedAt = new Date()
      await em.flush()
      const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
      await emitCrudUndoSideEffects({
        dataEngine, action: 'deleted', entity: record,
        identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
        indexer: groupIndexer,
      })
    }
  },
}

const updateGroupCommand: CommandHandler<CrisisGroupUpdateInput, { groupId: string }> = {
  id: 'critical_management.groups.update',
  async prepare(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisGroupUpdateSchema, input)
    const em = ctx.container.resolve('em') as EntityManager
    const snapshot = await loadGroupSnapshot(em, parsed.id)
    if (!snapshot) return {}
    return { before: snapshot }
  },
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisGroupUpdateSchema, input)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisGroup, { id: parsed.id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Crisis group not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    if (parsed.name !== undefined) record.name = parsed.name
    if (parsed.description !== undefined) record.description = parsed.description ?? null
    if (parsed.crisisId !== undefined) record.crisisId = parsed.crisisId ?? null
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'updated', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: groupIndexer,
    })
    return { groupId: record.id }
  },
  buildLog: async ({ snapshots, ctx }) => {
    const before = snapshots.before as GroupSnapshot | undefined
    if (!before) return null
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const after = await loadGroupSnapshot(em, before.id)
    if (!after) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.groups.update', 'Update crisis group'),
      resourceKind: 'critical_management.group',
      resourceId: before.id,
      tenantId: before.tenantId,
      organizationId: before.organizationId,
      snapshotBefore: before,
      snapshotAfter: after,
      payload: { undo: { before, after } satisfies GroupUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<GroupUndoPayload>(logEntry)
    const before = payload?.before ?? (logEntry?.snapshotBefore as GroupSnapshot | null | undefined)
    if (!before) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await em.findOne(CrisisGroup, { id: before.id })
    if (!record) return
    record.name = before.name
    record.description = before.description ?? null
    record.crisisId = before.crisisId ?? null
    record.deletedAt = before.deletedAt ? new Date(before.deletedAt) : null
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudUndoSideEffects({
      dataEngine, action: 'updated', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: groupIndexer,
    })
  },
}

const deleteGroupCommand: CommandHandler<{ id?: string }, { groupId: string }> = {
  id: 'critical_management.groups.delete',
  async prepare(input, ctx) {
    const id = input?.id
    if (!id) throw new CrudHttpError(400, { error: 'Group id is required.' })
    const em = ctx.container.resolve('em') as EntityManager
    const snapshot = await loadGroupSnapshot(em, id)
    if (!snapshot) return {}
    return { before: snapshot }
  },
  async execute(input, ctx) {
    const id = input?.id
    if (!id) throw new CrudHttpError(400, { error: 'Group id is required.' })
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisGroup, { id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Crisis group not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    record.deletedAt = new Date()
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'deleted', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: groupIndexer,
    })
    return { groupId: record.id }
  },
  buildLog: async ({ snapshots }) => {
    const before = snapshots.before as GroupSnapshot | undefined
    if (!before) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.groups.delete', 'Delete crisis group'),
      resourceKind: 'critical_management.group',
      resourceId: before.id,
      tenantId: before.tenantId,
      organizationId: before.organizationId,
      snapshotBefore: before,
      payload: { undo: { before } satisfies GroupUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<GroupUndoPayload>(logEntry)
    const before = payload?.before ?? (logEntry?.snapshotBefore as GroupSnapshot | null | undefined)
    if (!before) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    let record = await em.findOne(CrisisGroup, { id: before.id })
    if (!record) {
      record = em.create(CrisisGroup, {
        id: before.id, tenantId: before.tenantId, organizationId: before.organizationId,
        name: before.name, description: before.description ?? null, crisisId: before.crisisId ?? null,
        deletedAt: null, createdAt: new Date(), updatedAt: new Date(),
      })
      em.persist(record)
    } else {
      record.deletedAt = null
      record.name = before.name
      record.description = before.description ?? null
      record.updatedAt = new Date()
    }
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudUndoSideEffects({
      dataEngine, action: 'created', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: groupIndexer,
    })
  },
}

registerCommand(createGroupCommand)
registerCommand(updateGroupCommand)
registerCommand(deleteGroupCommand)
