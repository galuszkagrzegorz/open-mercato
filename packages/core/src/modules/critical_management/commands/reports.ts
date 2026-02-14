import type { CommandHandler } from '@open-mercato/shared/lib/commands'
import { registerCommand } from '@open-mercato/shared/lib/commands'
import type { EntityManager } from '@mikro-orm/postgresql'
import { CrudHttpError } from '@open-mercato/shared/lib/crud/errors'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { findOneWithDecryption } from '@open-mercato/shared/lib/encryption/find'
import { emitCrudSideEffects, emitCrudUndoSideEffects, parseWithCustomFields } from '@open-mercato/shared/lib/commands/helpers'
import type { DataEngine } from '@open-mercato/shared/lib/data/engine'
import type { CrudIndexerConfig } from '@open-mercato/shared/lib/crud/types'
import { CrisisReport } from '../data/entities'
import {
  crisisReportCreateSchema,
  crisisReportUpdateSchema,
  type CrisisReportCreateInput,
  type CrisisReportUpdateInput,
} from '../data/validators'
import { ensureOrganizationScope, ensureTenantScope, extractUndoPayload } from './shared'
import { E } from '#generated/entities.ids.generated'

const reportIndexer: CrudIndexerConfig<CrisisReport> = {
  entityType: E.critical_management?.crisis_report ?? 'critical_management:crisis_report',
}

type ReportSnapshot = {
  id: string
  tenantId: string
  organizationId: string
  title: string
  content: string | null
  reportType: string
  crisisId: string
  authorUserId: string | null
  deletedAt: string | null
}

type ReportUndoPayload = {
  before?: ReportSnapshot | null
  after?: ReportSnapshot | null
}

async function loadReportSnapshot(em: EntityManager, id: string): Promise<ReportSnapshot | null> {
  const record = await findOneWithDecryption(em, CrisisReport, { id }, undefined, { tenantId: null, organizationId: null })
  if (!record) return null
  return {
    id: record.id,
    tenantId: record.tenantId,
    organizationId: record.organizationId,
    title: record.title,
    content: record.content ?? null,
    reportType: record.reportType,
    crisisId: record.crisisId,
    authorUserId: record.authorUserId ?? null,
    deletedAt: record.deletedAt ? record.deletedAt.toISOString() : null,
  }
}

const createReportCommand: CommandHandler<CrisisReportCreateInput, { reportId: string }> = {
  id: 'critical_management.reports.create',
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisReportCreateSchema, input)
    ensureTenantScope(ctx, parsed.tenantId)
    ensureOrganizationScope(ctx, parsed.organizationId)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const now = new Date()
    const record = em.create(CrisisReport, {
      tenantId: parsed.tenantId,
      organizationId: parsed.organizationId,
      title: parsed.title,
      content: parsed.content ?? null,
      reportType: parsed.reportType ?? 'situation',
      crisisId: parsed.crisisId,
      authorUserId: parsed.authorUserId ?? ctx.auth?.userId ?? null,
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
      indexer: reportIndexer,
    })
    return { reportId: record.id }
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadReportSnapshot(em, result.reportId)
    if (!snapshot) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.reports.create', 'Create crisis report'),
      resourceKind: 'critical_management.report',
      resourceId: snapshot.id,
      tenantId: snapshot.tenantId,
      organizationId: snapshot.organizationId,
      snapshotAfter: snapshot,
      payload: { undo: { after: snapshot } satisfies ReportUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<ReportUndoPayload>(logEntry)
    const after = payload?.after
    if (!after) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await em.findOne(CrisisReport, { id: after.id })
    if (record) {
      record.deletedAt = new Date()
      record.updatedAt = new Date()
      await em.flush()
      const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
      await emitCrudUndoSideEffects({
        dataEngine, action: 'deleted', entity: record,
        identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
        indexer: reportIndexer,
      })
    }
  },
}

const updateReportCommand: CommandHandler<CrisisReportUpdateInput, { reportId: string }> = {
  id: 'critical_management.reports.update',
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisReportUpdateSchema, input)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisReport, { id: parsed.id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Crisis report not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    if (parsed.title !== undefined) record.title = parsed.title
    if (parsed.content !== undefined) record.content = parsed.content ?? null
    if (parsed.reportType !== undefined) record.reportType = parsed.reportType
    if (parsed.crisisId !== undefined) record.crisisId = parsed.crisisId
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'updated', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: reportIndexer,
    })
    return { reportId: record.id }
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadReportSnapshot(em, result.reportId)
    if (!snapshot) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.reports.update', 'Update crisis report'),
      resourceKind: 'critical_management.report',
      resourceId: snapshot.id,
      tenantId: snapshot.tenantId,
      organizationId: snapshot.organizationId,
      snapshotAfter: snapshot,
    }
  },
}

const deleteReportCommand: CommandHandler<{ id?: string }, { reportId: string }> = {
  id: 'critical_management.reports.delete',
  async execute(input, ctx) {
    const id = input?.id
    if (!id) throw new CrudHttpError(400, { error: 'Report id is required.' })
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisReport, { id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Crisis report not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    record.deletedAt = new Date()
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'deleted', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: reportIndexer,
    })
    return { reportId: record.id }
  },
  buildLog: async ({ result }) => {
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.reports.delete', 'Delete crisis report'),
      resourceKind: 'critical_management.report',
      resourceId: result.reportId,
      tenantId: '',
      organizationId: '',
    }
  },
}

registerCommand(createReportCommand)
registerCommand(updateReportCommand)
registerCommand(deleteReportCommand)
