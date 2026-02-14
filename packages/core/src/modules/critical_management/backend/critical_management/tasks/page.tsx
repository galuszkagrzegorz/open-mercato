"use client"

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { DataTable } from '@open-mercato/ui/backend/DataTable'
import type { ColumnDef } from '@tanstack/react-table'
import { Button } from '@open-mercato/ui/primitives/button'
import { RowActions } from '@open-mercato/ui/backend/RowActions'
import { apiCall, apiCallOrThrow } from '@open-mercato/ui/backend/utils/apiCall'
import { flash } from '@open-mercato/ui/backend/FlashMessages'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { CrudForm } from '@open-mercato/ui/backend/CrudForm'
import { createCrud } from '@open-mercato/ui/backend/utils/crud'
import type { FilterDef, FilterValues } from '@open-mercato/ui/backend/FilterBar'

type TaskRow = {
  id: string
  title: string
  description?: string | null
  status?: string | null
  priority?: string | null
  crisisId?: string | null
  assignedToUserId?: string | null
  dueDate?: string | null
  createdAt?: string | null
}

type TaskListResponse = {
  items?: Array<Record<string, unknown>>
  total?: number
  page?: number
  totalPages?: number
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString()
}

function priorityBadge(priority: string | null | undefined): React.ReactNode {
  if (!priority) return '-'
  const colors: Record<string, string> = {
    low: 'bg-blue-100 text-blue-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-orange-100 text-orange-800',
    urgent: 'bg-red-100 text-red-800',
  }
  return <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${colors[priority] ?? 'bg-gray-100'}`}>{priority}</span>
}

function statusBadge(status: string | null | undefined): React.ReactNode {
  if (!status) return '-'
  const colors: Record<string, string> = {
    pending: 'bg-gray-100 text-gray-700',
    in_progress: 'bg-blue-100 text-blue-800',
    completed: 'bg-green-100 text-green-800',
    cancelled: 'bg-red-100 text-red-800',
  }
  return <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${colors[status] ?? 'bg-gray-100'}`}>{status}</span>
}

function mapApiItem(item: Record<string, unknown>): TaskRow | null {
  const id = typeof item.id === 'string' ? item.id : null
  if (!id) return null
  return {
    id,
    title: typeof item.title === 'string' ? item.title : '',
    description: typeof item.description === 'string' ? item.description : null,
    status: typeof item.status === 'string' ? item.status : null,
    priority: typeof item.priority === 'string' ? item.priority : null,
    crisisId: typeof item.crisis_id === 'string' ? item.crisis_id : null,
    assignedToUserId: typeof item.assigned_to_user_id === 'string' ? item.assigned_to_user_id : null,
    dueDate: typeof item.due_date === 'string' ? item.due_date : null,
    createdAt: typeof item.created_at === 'string' ? item.created_at : null,
  }
}

export default function TasksListPage() {
  const searchParams = useSearchParams()
  const crisisIdFilter = searchParams?.get('crisisId') ?? undefined
  const [rows, setRows] = React.useState<TaskRow[]>([])
  const [page, setPage] = React.useState(1)
  const [pageSize] = React.useState(20)
  const [total, setTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [filterValues, setFilterValues] = React.useState<FilterValues>({})
  const [isLoading, setIsLoading] = React.useState(true)
  const [reloadToken, setReloadToken] = React.useState(0)
  const [showCreate, setShowCreate] = React.useState(false)
  const t = useT()

  const fetchData = React.useCallback(async () => {
    setIsLoading(true)
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('pageSize', String(pageSize))
    if (search) params.set('search', search)
    if (crisisIdFilter) params.set('crisisId', crisisIdFilter)
    if (filterValues.status) params.set('status', String(filterValues.status))
    if (filterValues.priority) params.set('priority', String(filterValues.priority))
    params.set('sortField', 'createdAt')
    params.set('sortDir', 'desc')
    const result = await apiCall<TaskListResponse>(`critical_management/tasks?${params.toString()}`)
    if (result.ok && result.data) {
      setRows((result.data.items ?? []).map(mapApiItem).filter(Boolean) as TaskRow[])
      setTotal(result.data.total ?? 0)
      setTotalPages(result.data.totalPages ?? 1)
    }
    setIsLoading(false)
  }, [page, pageSize, search, filterValues, crisisIdFilter, reloadToken])

  React.useEffect(() => { fetchData() }, [fetchData])

  const handleDelete = React.useCallback(async (id: string) => {
    await apiCallOrThrow('critical_management/tasks', { method: 'DELETE', body: JSON.stringify({ id }) })
    flash(t('critical_management.tasks.deleted', 'Task deleted'), 'success')
    setReloadToken((prev) => prev + 1)
  }, [t])

  const columns = React.useMemo<ColumnDef<TaskRow>[]>(() => [
    { accessorKey: 'title', header: t('critical_management.tasks.columns.title', 'Title') },
    { accessorKey: 'status', header: t('critical_management.tasks.columns.status', 'Status'), cell: ({ row }) => statusBadge(row.original.status) },
    { accessorKey: 'priority', header: t('critical_management.tasks.columns.priority', 'Priority'), cell: ({ row }) => priorityBadge(row.original.priority) },
    { accessorKey: 'dueDate', header: t('critical_management.tasks.columns.dueDate', 'Due Date'), cell: ({ row }) => formatDate(row.original.dueDate) },
    { accessorKey: 'createdAt', header: t('critical_management.tasks.columns.createdAt', 'Created'), cell: ({ row }) => formatDate(row.original.createdAt) },
    {
      id: 'actions', header: '',
      cell: ({ row }) => (
        <RowActions id={`task-${row.original.id}`} items={[
          { label: t('common.delete', 'Delete'), onClick: () => handleDelete(row.original.id), variant: 'destructive' },
        ]} />
      ),
    },
  ], [t, handleDelete])

  const filters = React.useMemo<FilterDef[]>(() => [
    {
      id: 'status', label: t('critical_management.tasks.filters.status', 'Status'), type: 'select' as const,
      options: [
        { label: t('critical_management.taskStatus.pending', 'Pending'), value: 'pending' },
        { label: t('critical_management.taskStatus.in_progress', 'In Progress'), value: 'in_progress' },
        { label: t('critical_management.taskStatus.completed', 'Completed'), value: 'completed' },
        { label: t('critical_management.taskStatus.cancelled', 'Cancelled'), value: 'cancelled' },
      ],
    },
    {
      id: 'priority', label: t('critical_management.tasks.filters.priority', 'Priority'), type: 'select' as const,
      options: [
        { label: t('critical_management.priority.low', 'Low'), value: 'low' },
        { label: t('critical_management.priority.medium', 'Medium'), value: 'medium' },
        { label: t('critical_management.priority.high', 'High'), value: 'high' },
        { label: t('critical_management.priority.urgent', 'Urgent'), value: 'urgent' },
      ],
    },
  ], [t])

  return (
    <Page>
      <PageBody>
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">{t('critical_management.tasks.title', 'Crisis Tasks')}</h1>
          <Button onClick={() => setShowCreate(true)}>
            {t('critical_management.tasks.create', 'New Task')}
          </Button>
        </div>
        {showCreate && (
          <div className="mb-6 p-4 border rounded-lg bg-gray-50">
            <CrudForm
              title={t('critical_management.tasks.createTitle', 'New Task')}
              fields={[
                { name: 'title', label: t('critical_management.tasks.form.title', 'Title'), type: 'text' as const, required: true },
                { name: 'description', label: t('critical_management.tasks.form.description', 'Description'), type: 'textarea' as const },
                {
                  name: 'priority', label: t('critical_management.tasks.form.priority', 'Priority'), type: 'select' as const,
                  options: [
                    { label: 'Low', value: 'low' }, { label: 'Medium', value: 'medium' },
                    { label: 'High', value: 'high' }, { label: 'Urgent', value: 'urgent' },
                  ],
                },
                { name: 'dueDate', label: t('critical_management.tasks.form.dueDate', 'Due Date'), type: 'date' as const },
              ]}
              initialValues={{ priority: 'medium' }}
              submitLabel={t('critical_management.tasks.form.submit', 'Create Task')}
              onSubmit={async (values) => {
                const payload: Record<string, unknown> = { ...values }
                if (crisisIdFilter) payload.crisisId = crisisIdFilter
                await createCrud('critical_management/tasks', payload)
                flash(t('critical_management.tasks.form.success', 'Task created'), 'success')
                setShowCreate(false)
                setReloadToken((prev) => prev + 1)
              }}
              onCancel={() => setShowCreate(false)}
            />
          </div>
        )}
        <DataTable
          columns={columns}
          data={rows}
          isLoading={isLoading}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t('critical_management.tasks.searchPlaceholder', 'Search tasks...')}
          filters={filters}
          filterValues={filterValues}
          onFilterChange={setFilterValues}
          page={page}
          pageSize={pageSize}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </PageBody>
    </Page>
  )
}
