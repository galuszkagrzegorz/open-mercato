import { z } from 'zod'
import { makeCrudRoute } from '@open-mercato/shared/lib/crud/factory'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { resolveCrudRecordId, parseScopedCommandInput } from '@open-mercato/shared/lib/api/scoped'
import { escapeLikePattern } from '@open-mercato/shared/lib/db/escapeLikePattern'
import { CrisisEvent } from '../../data/entities'
import { crisisEventCreateSchema, crisisEventUpdateSchema } from '../../data/validators'
import { E } from '#generated/entities.ids.generated'
import {
  createCriticalManagementCrudOpenApi,
  createPagedListResponseSchema,
  defaultOkResponseSchema,
} from '../openapi'

const routeMetadata = {
  GET: { requireAuth: true, requireFeatures: ['critical_management.crises.view'] },
  POST: { requireAuth: true, requireFeatures: ['critical_management.crises.manage'] },
  PUT: { requireAuth: true, requireFeatures: ['critical_management.crises.manage'] },
  DELETE: { requireAuth: true, requireFeatures: ['critical_management.crises.manage'] },
}

export const metadata = routeMetadata

const rawBodySchema = z.object({}).passthrough()

const listSchema = z
  .object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(50),
    search: z.string().optional(),
    severity: z.string().optional(),
    status: z.string().optional(),
    sortField: z.string().optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
    id: z.string().uuid().optional(),
  })
  .passthrough()

const crud = makeCrudRoute({
  metadata: routeMetadata,
  orm: {
    entity: CrisisEvent,
    idField: 'id',
    orgField: 'organizationId',
    tenantField: 'tenantId',
    softDeleteField: 'deletedAt',
  },
  indexer: { entityType: E.critical_management?.crisis_event ?? 'critical_management:crisis_event' },
  list: {
    schema: listSchema,
    entityId: E.critical_management?.crisis_event ?? 'critical_management:crisis_event',
    fields: [
      'id',
      'organization_id',
      'tenant_id',
      'title',
      'description',
      'severity',
      'status',
      'location_lat',
      'location_lng',
      'location_name',
      'start_date',
      'end_date',
      'commander_user_id',
      'created_by_user_id',
      'is_active',
      'created_at',
      'updated_at',
    ],
    sortFieldMap: {
      title: 'title',
      severity: 'severity',
      status: 'status',
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      startDate: 'start_date',
    },
    buildFilters: async (query) => {
      const filters: Record<string, unknown> = {}
      if (query.id) filters.id = { $eq: query.id }
      if (query.search) {
        filters.title = { $ilike: `%${escapeLikePattern(query.search)}%` }
      }
      if (query.severity) filters.severity = { $eq: query.severity }
      if (query.status) filters.status = { $eq: query.status }
      return filters
    },
  },
  actions: {
    create: {
      commandId: 'critical_management.crises.create',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisEventCreateSchema, raw ?? {}, ctx, translate)
      },
      response: ({ result }) => ({ id: result?.crisisId ?? null }),
      status: 201,
    },
    update: {
      commandId: 'critical_management.crises.update',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisEventUpdateSchema, raw ?? {}, ctx, translate)
      },
      response: () => ({ ok: true }),
    },
    delete: {
      commandId: 'critical_management.crises.delete',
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

const crisisListItemSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  title: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  severity: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  location_name: z.string().nullable().optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
})

export const openApi = createCriticalManagementCrudOpenApi({
  resourceName: 'Crisis event',
  pluralName: 'Crisis events',
  querySchema: listSchema,
  listResponseSchema: createPagedListResponseSchema(crisisListItemSchema),
  create: {
    schema: crisisEventCreateSchema,
    description: 'Creates a new crisis event.',
  },
  update: {
    schema: crisisEventUpdateSchema,
    responseSchema: defaultOkResponseSchema,
    description: 'Updates a crisis event by id.',
  },
  del: {
    schema: z.object({ id: z.string().uuid() }),
    responseSchema: defaultOkResponseSchema,
    description: 'Deletes a crisis event by id.',
  },
})
