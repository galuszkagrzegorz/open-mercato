import { z } from 'zod'
import { makeCrudRoute } from '@open-mercato/shared/lib/crud/factory'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { resolveCrudRecordId, parseScopedCommandInput } from '@open-mercato/shared/lib/api/scoped'
import { escapeLikePattern } from '@open-mercato/shared/lib/db/escapeLikePattern'
import { CrisisTask } from '../../data/entities'
import { crisisTaskCreateSchema, crisisTaskUpdateSchema } from '../../data/validators'
import { E } from '#generated/entities.ids.generated'
import {
  createCriticalManagementCrudOpenApi,
  createPagedListResponseSchema,
  defaultOkResponseSchema,
} from '../openapi'

const routeMetadata = {
  GET: { requireAuth: true, requireFeatures: ['critical_management.tasks.view'] },
  POST: { requireAuth: true, requireFeatures: ['critical_management.tasks.manage'] },
  PUT: { requireAuth: true, requireFeatures: ['critical_management.tasks.manage'] },
  DELETE: { requireAuth: true, requireFeatures: ['critical_management.tasks.manage'] },
}

export const metadata = routeMetadata

const rawBodySchema = z.object({}).passthrough()

const listSchema = z
  .object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(50),
    search: z.string().optional(),
    crisisId: z.string().uuid().optional(),
    status: z.string().optional(),
    priority: z.string().optional(),
    assignedToUserId: z.string().uuid().optional(),
    sortField: z.string().optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
  })
  .passthrough()

const crud = makeCrudRoute({
  metadata: routeMetadata,
  orm: {
    entity: CrisisTask,
    idField: 'id',
    orgField: 'organizationId',
    tenantField: 'tenantId',
    softDeleteField: 'deletedAt',
  },
  indexer: { entityType: E.critical_management?.crisis_task ?? 'critical_management:crisis_task' },
  list: {
    schema: listSchema,
    entityId: E.critical_management?.crisis_task ?? 'critical_management:crisis_task',
    fields: [
      'id',
      'organization_id',
      'tenant_id',
      'title',
      'description',
      'status',
      'priority',
      'crisis_id',
      'assigned_to_user_id',
      'due_date',
      'completed_at',
      'created_by_user_id',
      'is_active',
      'created_at',
      'updated_at',
    ],
    sortFieldMap: {
      title: 'title',
      priority: 'priority',
      status: 'status',
      dueDate: 'due_date',
      createdAt: 'created_at',
    },
    buildFilters: async (query) => {
      const filters: Record<string, unknown> = {}
      if (query.search) {
        filters.title = { $ilike: `%${escapeLikePattern(query.search)}%` }
      }
      if (query.crisisId) filters.crisis_id = { $eq: query.crisisId }
      if (query.status) filters.status = { $eq: query.status }
      if (query.priority) filters.priority = { $eq: query.priority }
      if (query.assignedToUserId) filters.assigned_to_user_id = { $eq: query.assignedToUserId }
      return filters
    },
  },
  actions: {
    create: {
      commandId: 'critical_management.tasks.create',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisTaskCreateSchema, raw ?? {}, ctx, translate)
      },
      response: ({ result }) => ({ id: result?.taskId ?? null }),
      status: 201,
    },
    update: {
      commandId: 'critical_management.tasks.update',
      schema: rawBodySchema,
      mapInput: async ({ raw, ctx }) => {
        const { translate } = await resolveTranslations()
        return parseScopedCommandInput(crisisTaskUpdateSchema, raw ?? {}, ctx, translate)
      },
      response: () => ({ ok: true }),
    },
    delete: {
      commandId: 'critical_management.tasks.delete',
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

const taskListItemSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  title: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  priority: z.string().nullable().optional(),
  crisis_id: z.string().uuid().nullable().optional(),
  assigned_to_user_id: z.string().uuid().nullable().optional(),
  due_date: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
})

export const openApi = createCriticalManagementCrudOpenApi({
  resourceName: 'Crisis task',
  pluralName: 'Crisis tasks',
  querySchema: listSchema,
  listResponseSchema: createPagedListResponseSchema(taskListItemSchema),
  create: {
    schema: crisisTaskCreateSchema,
    description: 'Creates a new crisis task.',
  },
  update: {
    schema: crisisTaskUpdateSchema,
    responseSchema: defaultOkResponseSchema,
    description: 'Updates a crisis task by id.',
  },
  del: {
    schema: z.object({ id: z.string().uuid() }),
    responseSchema: defaultOkResponseSchema,
    description: 'Deletes a crisis task by id.',
  },
})
