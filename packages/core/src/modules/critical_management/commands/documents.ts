import type { CommandHandler } from '@open-mercato/shared/lib/commands'
import { registerCommand } from '@open-mercato/shared/lib/commands'
import type { EntityManager } from '@mikro-orm/postgresql'
import { CrudHttpError } from '@open-mercato/shared/lib/crud/errors'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { findOneWithDecryption } from '@open-mercato/shared/lib/encryption/find'
import { emitCrudSideEffects, emitCrudUndoSideEffects, parseWithCustomFields } from '@open-mercato/shared/lib/commands/helpers'
import type { DataEngine } from '@open-mercato/shared/lib/data/engine'
import type { CrudIndexerConfig } from '@open-mercato/shared/lib/crud/types'
import { CrisisDocument } from '../data/entities'
import {
  crisisDocumentCreateSchema,
  crisisDocumentUpdateSchema,
  type CrisisDocumentCreateInput,
  type CrisisDocumentUpdateInput,
} from '../data/validators'
import { ensureOrganizationScope, ensureTenantScope, extractUndoPayload } from './shared'
import { E } from '#generated/entities.ids.generated'

const documentIndexer: CrudIndexerConfig<CrisisDocument> = {
  entityType: E.critical_management?.crisis_document ?? 'critical_management:crisis_document',
}

type DocumentSnapshot = {
  id: string
  tenantId: string
  organizationId: string
  title: string
  description: string | null
  documentType: string
  fileUrl: string | null
  fileName: string | null
  crisisId: string | null
  deletedAt: string | null
}

type DocumentUndoPayload = {
  before?: DocumentSnapshot | null
  after?: DocumentSnapshot | null
}

async function loadDocumentSnapshot(em: EntityManager, id: string): Promise<DocumentSnapshot | null> {
  const record = await findOneWithDecryption(em, CrisisDocument, { id }, undefined, { tenantId: null, organizationId: null })
  if (!record) return null
  return {
    id: record.id,
    tenantId: record.tenantId,
    organizationId: record.organizationId,
    title: record.title,
    description: record.description ?? null,
    documentType: record.documentType,
    fileUrl: record.fileUrl ?? null,
    fileName: record.fileName ?? null,
    crisisId: record.crisisId ?? null,
    deletedAt: record.deletedAt ? record.deletedAt.toISOString() : null,
  }
}

const createDocumentCommand: CommandHandler<CrisisDocumentCreateInput, { documentId: string }> = {
  id: 'critical_management.documents.create',
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisDocumentCreateSchema, input)
    ensureTenantScope(ctx, parsed.tenantId)
    ensureOrganizationScope(ctx, parsed.organizationId)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const now = new Date()
    const record = em.create(CrisisDocument, {
      tenantId: parsed.tenantId,
      organizationId: parsed.organizationId,
      title: parsed.title,
      description: parsed.description ?? null,
      documentType: parsed.documentType ?? 'other',
      fileUrl: parsed.fileUrl ?? null,
      fileName: parsed.fileName ?? null,
      fileSize: parsed.fileSize ?? null,
      mimeType: parsed.mimeType ?? null,
      crisisId: parsed.crisisId ?? null,
      uploadedByUserId: parsed.uploadedByUserId ?? ctx.auth?.userId ?? null,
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
      indexer: documentIndexer,
    })
    return { documentId: record.id }
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadDocumentSnapshot(em, result.documentId)
    if (!snapshot) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.documents.create', 'Create crisis document'),
      resourceKind: 'critical_management.document',
      resourceId: snapshot.id,
      tenantId: snapshot.tenantId,
      organizationId: snapshot.organizationId,
      snapshotAfter: snapshot,
      payload: { undo: { after: snapshot } satisfies DocumentUndoPayload },
    }
  },
  undo: async ({ logEntry, ctx }) => {
    const payload = extractUndoPayload<DocumentUndoPayload>(logEntry)
    const after = payload?.after
    if (!after) return
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await em.findOne(CrisisDocument, { id: after.id })
    if (record) {
      record.deletedAt = new Date()
      record.updatedAt = new Date()
      await em.flush()
      const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
      await emitCrudUndoSideEffects({
        dataEngine, action: 'deleted', entity: record,
        identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
        indexer: documentIndexer,
      })
    }
  },
}

const updateDocumentCommand: CommandHandler<CrisisDocumentUpdateInput, { documentId: string }> = {
  id: 'critical_management.documents.update',
  async execute(input, ctx) {
    const { parsed } = parseWithCustomFields(crisisDocumentUpdateSchema, input)
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisDocument, { id: parsed.id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Crisis document not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    if (parsed.title !== undefined) record.title = parsed.title
    if (parsed.description !== undefined) record.description = parsed.description ?? null
    if (parsed.documentType !== undefined) record.documentType = parsed.documentType
    if (parsed.fileUrl !== undefined) record.fileUrl = parsed.fileUrl ?? null
    if (parsed.fileName !== undefined) record.fileName = parsed.fileName ?? null
    if (parsed.fileSize !== undefined) record.fileSize = parsed.fileSize ?? null
    if (parsed.mimeType !== undefined) record.mimeType = parsed.mimeType ?? null
    if (parsed.crisisId !== undefined) record.crisisId = parsed.crisisId ?? null
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'updated', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: documentIndexer,
    })
    return { documentId: record.id }
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadDocumentSnapshot(em, result.documentId)
    if (!snapshot) return null
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.documents.update', 'Update crisis document'),
      resourceKind: 'critical_management.document',
      resourceId: snapshot.id,
      tenantId: snapshot.tenantId,
      organizationId: snapshot.organizationId,
      snapshotAfter: snapshot,
    }
  },
}

const deleteDocumentCommand: CommandHandler<{ id?: string }, { documentId: string }> = {
  id: 'critical_management.documents.delete',
  async execute(input, ctx) {
    const id = input?.id
    if (!id) throw new CrudHttpError(400, { error: 'Document id is required.' })
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const record = await findOneWithDecryption(em, CrisisDocument, { id, deletedAt: null }, undefined, {
      tenantId: ctx.auth?.tenantId ?? null, organizationId: ctx.auth?.orgId ?? null,
    })
    if (!record) throw new CrudHttpError(404, { error: 'Crisis document not found.' })
    ensureTenantScope(ctx, record.tenantId)
    ensureOrganizationScope(ctx, record.organizationId)
    record.deletedAt = new Date()
    record.updatedAt = new Date()
    await em.flush()
    const dataEngine = ctx.container.resolve('dataEngine') as DataEngine
    await emitCrudSideEffects({
      dataEngine, action: 'deleted', entity: record,
      identifiers: { id: record.id, organizationId: record.organizationId, tenantId: record.tenantId },
      indexer: documentIndexer,
    })
    return { documentId: record.id }
  },
  buildLog: async ({ result, ctx }) => {
    const em = (ctx.container.resolve('em') as EntityManager).fork()
    const snapshot = await loadDocumentSnapshot(em, result.documentId)
    const { translate } = await resolveTranslations()
    return {
      actionLabel: translate('critical_management.audit.documents.delete', 'Delete crisis document'),
      resourceKind: 'critical_management.document',
      resourceId: result.documentId,
      tenantId: snapshot?.tenantId ?? '',
      organizationId: snapshot?.organizationId ?? '',
      snapshotBefore: snapshot,
    }
  },
}

registerCommand(createDocumentCommand)
registerCommand(updateDocumentCommand)
registerCommand(deleteDocumentCommand)
