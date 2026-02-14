import { z } from 'zod'
import { makeCrudRoute } from '@open-mercato/shared/lib/crud/factory'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { resolveCrudRecordId, parseScopedCommandInput } from '@open-mercato/shared/lib/api/scoped'
import { escapeLikePattern } from '@open-mercato/shared/lib/db/escapeLikePattern'
import { CrisisReport } from '../../data/entities'
import { crisisReportCreateSchema, crisisReportUpdateSchema } from '../../data/validators'
import { E } from '#generated/entities.ids.generated'
import {
  createCriticalManagementCrudOpenApi,
  createPagedListResponseSchema,
  defaultOkResponseSchema,
} from '../openapi'

const routeMetadata = {
  GET: { requireAuth: true, requireFeatures: ['critical_management.reports.view'] },
  POST: { requireAuth: true, requireFeatures: ['critical_management.reports.manage'] },
  PUT: { requireAuth: true, requireFeatures: ['critical_management.reports.manage'] },
  DELETE: { requireAuth: true, requireFeatures: ['critical_management.reports.manage'] },
}

export const metadata = routeMetadata

const rawBodySchema = z.object({}).passthrough()

const listSchema = z
  .object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(50),
    search: z.string().optional(),
    crisisId: z.string().uuid().optional(),
    reportType: z.string().optional(),
    sortField: z.string().optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
  })
  .passthrough()

const crud = makeCrudRoute({
  metadata: routeMetadata,
  orm: {
    entity: CrisisReport,
    idField: 'id',
    orgField: 'organizationId',
    tenantField: 'tenantId',
    softDeleteField: 'deletedAt',
  },
  indexer: { entityType: E.critical_management?.crisis_report ?? 'critical_management:crisis_report' },
  list: {
    schema: listSchema,
    entityId: E.critical_management?.crisis_report ?? 'critical_management:crisis_report',
    fields: [
      'id',
      'organization_id',
      'tenant_id',
      'title',
      'content',
      'report_type',
      'crisis_id',
      'author_user_id',
      'is_active',
      'created_at',
      'updated_at',
    ],
    sortFieldMap: {
      title: 'title',
      reportType: 'report_type',
      createdAt: 'created_at',
    },
    buildFilters: async (query) => {
      const filters: Record<string, unknown> = {}
      if (query.search) {
        filters.title = { $ilike: `%${escapeLikePattern(query.search)}%` }
      }
      if (query.crisisId) filters.crisis_id = { $eq: query.crisisId }
      if (query.reportType) filters.report_type = { $eq: query.reportType }
      return filters
    },
  },
  actions: {
    create: {
      commandId: 'critical_management.reports.create',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisReportCreateSchema, raw ?? {}, ctx, translate)
      },
      response: ({ result }) => ({ id: result?.reportId ?? null }),
      status: 201,
    },
    update: {
      commandId: 'critical_management.reports.update',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisReportUpdateSchema, raw ?? {}, ctx, translate)
      },
      response: () => ({ ok: true }),
    },
    delete: {
      commandId: 'critical_management.reports.delete',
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

const reportListItemSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  title: z.string().nullable().optional(),
  report_type: z.string().nullable().optional(),
  crisis_id: z.string().uuid().nullable().optional(),
  author_user_id: z.string().uuid().nullable().optional(),
  created_at: z.string().nullable().optional(),
})

export const openApi = createCriticalManagementCrudOpenApi({
  resourceName: 'Crisis report',
  pluralName: 'Crisis reports',
  querySchema: listSchema,
  listResponseSchema: createPagedListResponseSchema(reportListItemSchema),
  create: {
    schema: crisisReportCreateSchema,
    description: 'Creates a new crisis report.',
  },
  update: {
    schema: crisisReportUpdateSchema,
    responseSchema: defaultOkResponseSchema,
    description: 'Updates a crisis report by id.',
  },
  del: {
    schema: z.object({ id: z.string().uuid() }),
    responseSchema: defaultOkResponseSchema,
    description: 'Deletes a crisis report by id.',
  },
})
