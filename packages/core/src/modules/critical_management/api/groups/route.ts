import { z } from 'zod'
import { makeCrudRoute } from '@open-mercato/shared/lib/crud/factory'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { resolveCrudRecordId, parseScopedCommandInput } from '@open-mercato/shared/lib/api/scoped'
import { escapeLikePattern } from '@open-mercato/shared/lib/db/escapeLikePattern'
import { CrisisGroup } from '../../data/entities'
import { crisisGroupCreateSchema, crisisGroupUpdateSchema } from '../../data/validators'
import { E } from '#generated/entities.ids.generated'
import {
  createCriticalManagementCrudOpenApi,
  createPagedListResponseSchema,
  defaultOkResponseSchema,
} from '../openapi'

const routeMetadata = {
  GET: { requireAuth: true, requireFeatures: ['critical_management.groups.view'] },
  POST: { requireAuth: true, requireFeatures: ['critical_management.groups.manage'] },
  PUT: { requireAuth: true, requireFeatures: ['critical_management.groups.manage'] },
  DELETE: { requireAuth: true, requireFeatures: ['critical_management.groups.manage'] },
}

export const metadata = routeMetadata

const rawBodySchema = z.object({}).passthrough()

const listSchema = z
  .object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(50),
    search: z.string().optional(),
    crisisId: z.string().uuid().optional(),
    sortField: z.string().optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
  })
  .passthrough()

const crud = makeCrudRoute({
  metadata: routeMetadata,
  orm: {
    entity: CrisisGroup,
    idField: 'id',
    orgField: 'organizationId',
    tenantField: 'tenantId',
    softDeleteField: 'deletedAt',
  },
  indexer: { entityType: E.critical_management?.crisis_group ?? 'critical_management:crisis_group' },
  list: {
    schema: listSchema,
    entityId: E.critical_management?.crisis_group ?? 'critical_management:crisis_group',
    fields: [
      'id',
      'organization_id',
      'tenant_id',
      'name',
      'description',
      'crisis_id',
      'is_active',
      'created_at',
      'updated_at',
    ],
    sortFieldMap: {
      name: 'name',
      createdAt: 'created_at',
    },
    buildFilters: async (query) => {
      const filters: Record<string, unknown> = {}
      if (query.search) {
        filters.name = { $ilike: `%${escapeLikePattern(query.search)}%` }
      }
      if (query.crisisId) filters.crisis_id = { $eq: query.crisisId }
      return filters
    },
  },
  actions: {
    create: {
      commandId: 'critical_management.groups.create',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisGroupCreateSchema, raw ?? {}, ctx, translate)
      },
      response: ({ result }) => ({ id: result?.groupId ?? null }),
      status: 201,
    },
    update: {
      commandId: 'critical_management.groups.update',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisGroupUpdateSchema, raw ?? {}, ctx, translate)
      },
      response: () => ({ ok: true }),
    },
    delete: {
      commandId: 'critical_management.groups.delete',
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

const groupListItemSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  name: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  crisis_id: z.string().uuid().nullable().optional(),
  created_at: z.string().nullable().optional(),
})

export const openApi = createCriticalManagementCrudOpenApi({
  resourceName: 'Crisis group',
  pluralName: 'Crisis groups',
  querySchema: listSchema,
  listResponseSchema: createPagedListResponseSchema(groupListItemSchema),
  create: {
    schema: crisisGroupCreateSchema,
    description: 'Creates a new crisis group.',
  },
  update: {
    schema: crisisGroupUpdateSchema,
    responseSchema: defaultOkResponseSchema,
    description: 'Updates a crisis group by id.',
  },
  del: {
    schema: z.object({ id: z.string().uuid() }),
    responseSchema: defaultOkResponseSchema,
    description: 'Deletes a crisis group by id.',
  },
})
