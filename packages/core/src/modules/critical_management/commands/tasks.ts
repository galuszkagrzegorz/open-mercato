import type { CommandHandler } from '@open-mercato/shared/lib/commands'
import { registerCommand } from '@open-mercato/shared/lib/commands'
import type { EntityManager } from '@mikro-orm/postgresql'
import { CrudHttpError } from '@open-mercato/shared/lib/crud/errors'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { findOneWithDecryption } from '@open-mercato/shared/lib/encryption/find'
import { emitCrudSideEffects, emitCrudUndoSideEffects, parseWithCustomFields } from '@open-mercato/shared/lib/commands/helpers'
import type { DataEngine } from '@open-mercato/shared/lib/data/engine'
import type { CrudIndexerConfig } from '@open-mercato/shared/lib/crud/types'
import { CrisisTask } from '../data/entities'
import {
  crisisTaskCreateSchema,
  crisisTaskUpdateSchema,
  type CrisisTaskCreateInput,
  type CrisisTaskUpdateInput,
} from '../data/validators'
import { ensureOrganizationScope, ensureTenantScope, extractUndoPayload } from './shared'
import { E } from '#generated/entities.ids.generated'

const taskIndexer: CrudIndexerConfig<CrisisTask> = {
  entityType: E.critical_management?.crisis_task ?? 'critical_management:crisis_task',
}

type TaskSnapshot = {
  id: string
  tenantId: string
  organizationId: string
  title: string
  description: string | null
  status: string
  priority: string
  crisisId: string | null
  assignedToUserId: string | null
  dueDate: string | null
  completedAt: string | null
  createdByUserId: string | null
  deletedAt: string | null
}

type TaskUndoPayload = {
  before?: TaskSnapshot | null
  after?: TaskSnapshot | null
}

async function loadTaskSnapshot(em: EntityManager, id: string): Promise<TaskSnapshot | null> {
  const record = await findOneWithDecryption(em, CrisisTask, { id }, undefined, { tenantId: null, organizationId: null })
  if (!record) return null
  return {
    id: record.id,
    tenantId: record.tenantId,
    organizationId: record.organizationId,
    title: record.title,
    description: record.description ?? null,
    status: record.status,
    priority: record.priority,
    crisisId: record.crisisId ?? null,
    assignedToUserId: record.assignedToUserId ?? null,
    dueDate: record.dueDate ? record.dueDate.toISOString() : null,
    completedAt: record.completedAt ? record.completedAt.toISOString() : null,
    createdByUserId: record.createdByUserId ?? null,
    deletedAt: record.deletedAt ? record.deletedAt.toISOString() : null,
  }
}

const createTaskCommand: CommandHandler<CrisisTaskCreateInput, { taskId: string }> = {
  id: 'critical_management.tasks.create',
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisTaskCreateSchema, input)
    ensureTenantScope(ctx, parsed.tenantId)
    ensureOrganizationScope(ctx, parsed.organizationId)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const now = new Date()
    const record = em.create(CrisisTask, {
      tenantId: parsed.tenantId,
      organizationId: parsed.organizationId,
      title: parsed.title,
      description: parsed.description ?? null,
      status: parsed.status ?? 'pending',
      priority: parsed.priority ?? 'medium',
      crisisId: parsed.crisisId ?? null,
      assignedToUserId: parsed.assignedToUserId ?? null,
      dueDate: parsed.dueDate ?? null,
      completedAt: null,
      createdByUserId: parsed.createdByUserId ?? ctx.auth?.userId ?? null,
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
      indexer: taskIndexer,
    })
    return { taskId: record.id }
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadTaskSnapshot(em, result.taskId)
    if (!snapshot) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.tasks.create', 'Create crisis task'),
      resourceKind: 'critical_management.task',
      resourceId: snapshot.id,
      tenantId: snapshot.tenantId,
      organizationId: snapshot.organizationId,
      snapshotAfter: snapshot,
      payload: { undo: { after: snapshot } satisfies TaskUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<TaskUndoPayload>(logEntry)
    const after = payload?.after
    if (!after) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await em.findOne(CrisisTask, { id: after.id })
    if (record) {
      record.deletedAt = new Date()
      record.updatedAt = new Date()
      await em.flush()
      const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
      await emitCrudUndoSideEffects({
        dataEngine, action: 'deleted', entity: record,
        identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
        indexer: taskIndexer,
      })
    }
  },
}

const updateTaskCommand: CommandHandler<CrisisTaskUpdateInput, { taskId: string }> = {
  id: 'critical_management.tasks.update',
  async prepare(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisTaskUpdateSchema, input)
    const em = ctx.container.resolve('em') as EntityManager
    const snapshot = await loadTaskSnapshot(em, parsed.id)
    if (!snapshot) return {}
    return { before: snapshot }
  },
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisTaskUpdateSchema, input)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisTask, { id: parsed.id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Crisis task not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    if (parsed.title !== undefined) record.title = parsed.title
    if (parsed.description !== undefined) record.description = parsed.description ?? null
    if (parsed.status !== undefined) {
      record.status = parsed.status
      if (parsed.status === 'completed' && !record.completedAt) record.completedAt = new Date()
      if (parsed.status !== 'completed') record.completedAt = null
    }
    if (parsed.priority !== undefined) record.priority = parsed.priority
    if (parsed.crisisId !== undefined) record.crisisId = parsed.crisisId ?? null
    if (parsed.assignedToUserId !== undefined) record.assignedToUserId = parsed.assignedToUserId ?? null
    if (parsed.dueDate !== undefined) record.dueDate = parsed.dueDate ?? null
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'updated', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: taskIndexer,
    })
    return { taskId: record.id }
  },
  buildLog: async ({ snapshots, ctx }) => {
    const before = snapshots.before as TaskSnapshot | undefined
    if (!before) return null
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const after = await loadTaskSnapshot(em, before.id)
    if (!after) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.tasks.update', 'Update crisis task'),
      resourceKind: 'critical_management.task',
      resourceId: before.id,
      tenantId: before.tenantId,
      organizationId: before.organizationId,
      snapshotBefore: before,
      snapshotAfter: after,
      payload: { undo: { before, after } satisfies TaskUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<TaskUndoPayload>(logEntry)
    const before = payload?.before ?? (logEntry?.snapshotBefore as TaskSnapshot | null | undefined)
    if (!before) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await em.findOne(CrisisTask, { id: before.id })
    if (!record) return
    record.title = before.title
    record.description = before.description ?? null
    record.status = before.status as CrisisTask['status']
    record.priority = before.priority as CrisisTask['priority']
    record.crisisId = before.crisisId ?? null
    record.assignedToUserId = before.assignedToUserId ?? null
    record.dueDate = before.dueDate ? new Date(before.dueDate) : null
    record.completedAt = before.completedAt ? new Date(before.completedAt) : null
    record.deletedAt = before.deletedAt ? new Date(before.deletedAt) : null
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudUndoSideEffects({
      dataEngine, action: 'updated', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: taskIndexer,
    })
  },
}

const deleteTaskCommand: CommandHandler<{ id?: string }, { taskId: string }> = {
  id: 'critical_management.tasks.delete',
  async prepare(input, ctx) {
    const id = input?.id
    if (!id) throw new CrudHttpError(400, { error: 'Task id is required.' })
    const em = ctx.container.resolve('em') as EntityManager
    const snapshot = await loadTaskSnapshot(em, id)
    if (!snapshot) return {}
    return { before: snapshot }
  },
  async execute(input, ctx) {
    const id = input?.id
    if (!id) throw new CrudHttpError(400, { error: 'Task id is required.' })
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisTask, { id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Crisis task not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    record.deletedAt = new Date()
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'deleted', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: taskIndexer,
    })
    return { taskId: record.id }
  },
  buildLog: async ({ snapshots }) => {
    const before = snapshots.before as TaskSnapshot | undefined
    if (!before) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.tasks.delete', 'Delete crisis task'),
      resourceKind: 'critical_management.task',
      resourceId: before.id,
      tenantId: before.tenantId,
      organizationId: before.organizationId,
      snapshotBefore: before,
      payload: { undo: { before } satisfies TaskUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<TaskUndoPayload>(logEntry)
    const before = payload?.before ?? (logEntry?.snapshotBefore as TaskSnapshot | null | undefined)
    if (!before) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    let record = await em.findOne(CrisisTask, { id: before.id })
    if (!record) {
      record = em.create(CrisisTask, {
        id: before.id, tenantId: before.tenantId, organizationId: before.organizationId,
        title: before.title, description: before.description ?? null,
        status: before.status as CrisisTask['status'], priority: before.priority as CrisisTask['priority'],
        crisisId: before.crisisId ?? null, assignedToUserId: before.assignedToUserId ?? null,
        dueDate: before.dueDate ? new Date(before.dueDate) : null,
        completedAt: before.completedAt ? new Date(before.completedAt) : null,
        createdByUserId: before.createdByUserId ?? null,
        deletedAt: null, createdAt: new Date(), updatedAt: new Date(),
      })
      em.persist(record)
    } else {
      record.deletedAt = null
      record.title = before.title
      record.status = before.status as CrisisTask['status']
      record.priority = before.priority as CrisisTask['priority']
      record.updatedAt = new Date()
    }
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudUndoSideEffects({
      dataEngine, action: 'created', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: taskIndexer,
    })
  },
}

registerCommand(createTaskCommand)
registerCommand(updateTaskCommand)
registerCommand(deleteTaskCommand)
