import { z } from 'zod'
import { makeCrudRoute } from '@open-mercato/shared/lib/crud/factory'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { resolveCrudRecordId, parseScopedCommandInput } from '@open-mercato/shared/lib/api/scoped'
import { escapeLikePattern } from '@open-mercato/shared/lib/db/escapeLikePattern'
import { CrisisDocument } from '../../data/entities'
import { crisisDocumentCreateSchema, crisisDocumentUpdateSchema } from '../../data/validators'
import { E } from '#generated/entities.ids.generated'
import {
  createCriticalManagementCrudOpenApi,
  createPagedListResponseSchema,
  defaultOkResponseSchema,
} from '../openapi'

const routeMetadata = {
  GET: { requireAuth: true, requireFeatures: ['critical_management.documents.view'] },
  POST: { requireAuth: true, requireFeatures: ['critical_management.documents.manage'] },
  PUT: { requireAuth: true, requireFeatures: ['critical_management.documents.manage'] },
  DELETE: { requireAuth: true, requireFeatures: ['critical_management.documents.manage'] },
}

export const metadata = routeMetadata

const rawBodySchema = z.object({}).passthrough()

const listSchema = z
  .object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(50),
    search: z.string().optional(),
    crisisId: z.string().uuid().optional(),
    documentType: z.string().optional(),
    sortField: z.string().optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
  })
  .passthrough()

const crud = makeCrudRoute({
  metadata: routeMetadata,
  orm: {
    entity: CrisisDocument,
    idField: 'id',
    orgField: 'organizationId',
    tenantField: 'tenantId',
    softDeleteField: 'deletedAt',
  },
  indexer: { entityType: E.critical_management?.crisis_document ?? 'critical_management:crisis_document' },
  list: {
    schema: listSchema,
    entityId: E.critical_management?.crisis_document ?? 'critical_management:crisis_document',
    fields: [
      'id',
      'organization_id',
      'tenant_id',
      'title',
      'description',
      'document_type',
      'file_url',
      'file_name',
      'file_size',
      'mime_type',
      'crisis_id',
      'uploaded_by_user_id',
      'is_active',
      'created_at',
      'updated_at',
    ],
    sortFieldMap: {
      title: 'title',
      documentType: 'document_type',
      createdAt: 'created_at',
    },
    buildFilters: async (query) => {
      const filters: Record<string, unknown> = {}
      if (query.search) {
        filters.title = { $ilike: `%${escapeLikePattern(query.search)}%` }
      }
      if (query.crisisId) filters.crisis_id = { $eq: query.crisisId }
      if (query.documentType) filters.document_type = { $eq: query.documentType }
      return filters
    },
  },
  actions: {
    create: {
      commandId: 'critical_management.documents.create',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisDocumentCreateSchema, raw ?? {}, ctx, translate)
      },
      response: ({ result }) => ({ id: result?.documentId ?? null }),
      status: 201,
    },
    update: {
      commandId: 'critical_management.documents.update',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisDocumentUpdateSchema, raw ?? {}, ctx, translate)
      },
      response: () => ({ ok: true }),
    },
    delete: {
      commandId: 'critical_management.documents.delete',
      schema: rawBodySchema,
      mapInput: async ({ parsed, ctx }) => {
        const { translate } = await resolveTranslations()
        const id = resolveCrudRecordId(parsed, ctx, translate)
        return { id }
      },
      response: () => ({ ok: true }),
    },
  },
})

export const GET = crud.GET
export const POST = crud.POST
export const PUT = crud.PUT
export const DELETE = crud.DELETE

const documentListItemSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  title: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  document_type: z.string().nullable().optional(),
  file_name: z.string().nullable().optional(),
  file_size: z.number().nullable().optional(),
  crisis_id: z.string().uuid().nullable().optional(),
  created_at: z.string().nullable().optional(),
})

export const openApi = createCriticalManagementCrudOpenApi({
  resourceName: 'Crisis document',
  pluralName: 'Crisis documents',
  querySchema: listSchema,
  listResponseSchema: createPagedListResponseSchema(documentListItemSchema),
  create: {
    schema: crisisDocumentCreateSchema,
    description: 'Creates a new crisis document.',
  },
  update: {
    schema: crisisDocumentUpdateSchema,
    responseSchema: defaultOkResponseSchema,
    description: 'Updates a crisis document by id.',
  },
  del: {
    schema: z.object({ id: z.string().uuid() }),
    responseSchema: defaultOkResponseSchema,
    description: 'Deletes a crisis document by id.',
  },
})
