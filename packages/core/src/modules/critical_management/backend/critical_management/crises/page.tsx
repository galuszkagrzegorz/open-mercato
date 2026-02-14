"use client"

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { DataTable } from '@open-mercato/ui/backend/DataTable'
import type { ColumnDef } from '@tanstack/react-table'
import { Button } from '@open-mercato/ui/primitives/button'
import { RowActions } from '@open-mercato/ui/backend/RowActions'
import { apiCall, apiCallOrThrow } from '@open-mercato/ui/backend/utils/apiCall'
import { flash } from '@open-mercato/ui/backend/FlashMessages'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { LoadingMessage, ErrorMessage } from '@open-mercato/ui/backend/detail'
import type { FilterDef, FilterValues } from '@open-mercato/ui/backend/FilterBar'

type CrisisRow = {
  id: string
  title: string
  description?: string | null
  severity?: string | null
  status?: string | null
  locationName?: string | null
  startDate?: string | null
  createdAt?: string | null
}

type CrisisListResponse = {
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

function severityBadge(severity: string | null | undefined): React.ReactNode {
  if (!severity) return '-'
  const colors: Record<string, string> = {
    low: 'bg-blue-100 text-blue-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-orange-100 text-orange-800',
    critical: 'bg-red-100 text-red-800',
  }
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${colors[severity] ?? 'bg-gray-100 text-gray-800'}`}>
      {severity}
    </span>
  )
}

function statusBadge(status: string | null | undefined): React.ReactNode {
  if (!status) return '-'
  const colors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-700',
    active: 'bg-red-100 text-red-800',
    monitoring: 'bg-yellow-100 text-yellow-800',
    resolved: 'bg-green-100 text-green-800',
    closed: 'bg-gray-200 text-gray-500',
  }
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${colors[status] ?? 'bg-gray-100 text-gray-800'}`}>
      {status}
    </span>
  )
}

function mapApiItem(item: Record<string, unknown>): CrisisRow | null {
  const id = typeof item.id === 'string' ? item.id : null
  if (!id) return null
  return {
    id,
    title: typeof item.title === 'string' ? item.title : '',
    description: typeof item.description === 'string' ? item.description : null,
    severity: typeof item.severity === 'string' ? item.severity : null,
    status: typeof item.status === 'string' ? item.status : null,
    locationName: typeof item.location_name === 'string' ? item.location_name : null,
    startDate: typeof item.start_date === 'string' ? item.start_date : null,
    createdAt: typeof item.created_at === 'string' ? item.created_at : null,
  }
}

export default function CrisesListPage() {
  const [rows, setRows] = React.useState<CrisisRow[]>([])
  const [page, setPage] = React.useState(1)
  const [pageSize] = React.useState(20)
  const [total, setTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [filterValues, setFilterValues] = React.useState<FilterValues>({})
  const [isLoading, setIsLoading] = React.useState(true)
  const [reloadToken, setReloadToken] = React.useState(0)
  const t = useT()
  const router = useRouter()

  const fetchData = React.useCallback(async () => {
    setIsLoading(true)
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('pageSize', String(pageSize))
    if (search) params.set('search', search)
    if (filterValues.severity) params.set('severity', String(filterValues.severity))
    if (filterValues.status) params.set('status', String(filterValues.status))
    params.set('sortField', 'createdAt')
    params.set('sortDir', 'desc')

    const result = await apiCall<CrisisListResponse>(`critical_management/crises?${params.toString()}`)
    if (result.ok && result.data) {
      const mapped = (result.data.items ?? []).map(mapApiItem).filter(Boolean) as CrisisRow[]
      setRows(mapped)
      setTotal(result.data.total ?? 0)
      setTotalPages(result.data.totalPages ?? 1)
    }
    setIsLoading(false)
  }, [page, pageSize, search, filterValues, reloadToken])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleDelete = React.useCallback(async (id: string) => {
    const result = await apiCallOrThrow(`critical_management/crises`, {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    })
    flash(t('critical_management.crises.deleted', 'Crisis deleted'), 'success')
    setReloadToken((prev) => prev + 1)
  }, [t])

  const columns = React.useMemo<ColumnDef<CrisisRow>[]>(() => [
    {
      accessorKey: 'title',
      header: t('critical_management.crises.columns.title', 'Title'),
      cell: ({ row }) => (
        <Link href={`/backend/critical_management/crises/${row.original.id}`} className="text-blue-600 hover:underline">
          {row.original.title}
        </Link>
      ),
    },
    {
      accessorKey: 'severity',
      header: t('critical_management.crises.columns.severity', 'Severity'),
      cell: ({ row }) => severityBadge(row.original.severity),
    },
    {
      accessorKey: 'status',
      header: t('critical_management.crises.columns.status', 'Status'),
      cell: ({ row }) => statusBadge(row.original.status),
    },
    {
      accessorKey: 'locationName',
      header: t('critical_management.crises.columns.location', 'Location'),
      cell: ({ row }) => row.original.locationName ?? '-',
    },
    {
      accessorKey: 'startDate',
      header: t('critical_management.crises.columns.startDate', 'Start Date'),
      cell: ({ row }) => formatDate(row.original.startDate),
    },
    {
      accessorKey: 'createdAt',
      header: t('critical_management.crises.columns.createdAt', 'Created'),
      cell: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <RowActions
          id={`crisis-${row.original.id}`}
          items={[
            {
              label: t('common.edit', 'Edit'),
              onClick: () => router.push(`/backend/critical_management/crises/${row.original.id}`),
            },
            {
              label: t('common.delete', 'Delete'),
              onClick: () => handleDelete(row.original.id),
              variant: 'destructive',
            },
          ]}
        />
      ),
    },
  ], [t, router, handleDelete])

  const filters = React.useMemo<FilterDef[]>(() => [
    {
      id: 'severity',
      label: t('critical_management.crises.filters.severity', 'Severity'),
      type: 'select' as const,
      options: [
        { label: t('critical_management.severity.low', 'Low'), value: 'low' },
        { label: t('critical_management.severity.medium', 'Medium'), value: 'medium' },
        { label: t('critical_management.severity.high', 'High'), value: 'high' },
        { label: t('critical_management.severity.critical', 'Critical'), value: 'critical' },
      ],
    },
    {
      id: 'status',
      label: t('critical_management.crises.filters.status', 'Status'),
      type: 'select' as const,
      options: [
        { label: t('critical_management.status.draft', 'Draft'), value: 'draft' },
        { label: t('critical_management.status.active', 'Active'), value: 'active' },
        { label: t('critical_management.status.monitoring', 'Monitoring'), value: 'monitoring' },
        { label: t('critical_management.status.resolved', 'Resolved'), value: 'resolved' },
        { label: t('critical_management.status.closed', 'Closed'), value: 'closed' },
      ],
    },
  ], [t])

  return (
    <Page>
      <PageBody>
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">{t('critical_management.crises.title', 'Crisis Events')}</h1>
          <Button asChild>
            <Link href="/backend/critical_management/crises/create">
              {t('critical_management.crises.create', 'New Crisis')}
            </Link>
          </Button>
        </div>
        <DataTable
          columns={columns}
          data={rows}
          isLoading={isLoading}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t('critical_management.crises.searchPlaceholder', 'Search crises...')}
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
