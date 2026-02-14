import { z } from 'zod'
import { makeCrudRoute } from '@open-mercato/shared/lib/crud/factory'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { resolveCrudRecordId, parseScopedCommandInput } from '@open-mercato/shared/lib/api/scoped'
import { escapeLikePattern } from '@open-mercato/shared/lib/db/escapeLikePattern'
import { CrisisMapMarker } from '../../data/entities'
import { crisisMapMarkerCreateSchema, crisisMapMarkerUpdateSchema } from '../../data/validators'
import { E } from '#generated/entities.ids.generated'
import {
  createCriticalManagementCrudOpenApi,
  createPagedListResponseSchema,
  defaultOkResponseSchema,
} from '../openapi'

const routeMetadata = {
  GET: { requireAuth: true, requireFeatures: ['critical_management.map.view'] },
  POST: { requireAuth: true, requireFeatures: ['critical_management.map.manage'] },
  PUT: { requireAuth: true, requireFeatures: ['critical_management.map.manage'] },
  DELETE: { requireAuth: true, requireFeatures: ['critical_management.map.manage'] },
}

export const metadata = routeMetadata

const rawBodySchema = z.object({}).passthrough()

const listSchema = z
  .object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(50),
    crisisId: z.string().uuid().optional(),
    markerType: z.string().optional(),
    search: z.string().optional(),
    sortField: z.string().optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
  })
  .passthrough()

const crud = makeCrudRoute({
  metadata: routeMetadata,
  orm: {
    entity: CrisisMapMarker,
    idField: 'id',
    orgField: 'organizationId',
    tenantField: 'tenantId',
    softDeleteField: 'deletedAt',
  },
  list: {
    schema: listSchema,
    fields: [
      'id',
      'organization_id',
      'tenant_id',
      'crisis_id',
      'latitude',
      'longitude',
      'label',
      'description',
      'marker_type',
      'icon',
      'color',
      'created_at',
      'updated_at',
    ],
    sortFieldMap: {
      label: 'label',
      markerType: 'marker_type',
      createdAt: 'created_at',
    },
    buildFilters: async (query) => {
      const filters: Record<string, unknown> = {}
      if (query.crisisId) filters.crisis_id = { $eq: query.crisisId }
      if (query.markerType) filters.marker_type = { $eq: query.markerType }
      if (query.search) {
        filters.label = { $ilike: `%${escapeLikePattern(query.search)}%` }
      }
      return filters
    },
  },
  actions: {
    create: {
      commandId: 'critical_management.map_markers.create',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisMapMarkerCreateSchema, raw ?? {}, ctx, translate)
      },
      response: ({ result }) => ({ id: result?.markerId ?? null }),
      status: 201,
    },
    update: {
      commandId: 'critical_management.map_markers.update',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisMapMarkerUpdateSchema, raw ?? {}, ctx, translate)
      },
      response: () => ({ ok: true }),
    },
    delete: {
      commandId: 'critical_management.map_markers.delete',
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

const mapMarkerListItemSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  crisis_id: z.string().uuid().nullable().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  label: z.string().nullable().optional(),
  marker_type: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
})

export const openApi = createCriticalManagementCrudOpenApi({
  resourceName: 'Crisis map marker',
  pluralName: 'Crisis map markers',
  querySchema: listSchema,
  listResponseSchema: createPagedListResponseSchema(mapMarkerListItemSchema),
  create: {
    schema: crisisMapMarkerCreateSchema,
    description: 'Creates a new map marker for a crisis.',
  },
  update: {
    schema: crisisMapMarkerUpdateSchema,
    responseSchema: defaultOkResponseSchema,
    description: 'Updates a map marker by id.',
  },
  del: {
    schema: z.object({ id: z.string().uuid() }),
    responseSchema: defaultOkResponseSchema,
    description: 'Deletes a map marker by id.',
  },
})
