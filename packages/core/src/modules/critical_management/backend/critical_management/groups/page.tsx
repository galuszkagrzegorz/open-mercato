"use client"

import * as React from 'react'
import { useRouter } from 'next/navigation'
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

type GroupRow = {
  id: string
  name: string
  description?: string | null
  crisisId?: string | null
  createdAt?: string | null
}

type GroupListResponse = {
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

function mapApiItem(item: Record<string, unknown>): GroupRow | null {
  const id = typeof item.id === 'string' ? item.id : null
  if (!id) return null
  return {
    id,
    name: typeof item.name === 'string' ? item.name : '',
    description: typeof item.description === 'string' ? item.description : null,
    crisisId: typeof item.crisis_id === 'string' ? item.crisis_id : null,
    createdAt: typeof item.created_at === 'string' ? item.created_at : null,
  }
}

export default function GroupsListPage() {
  const [rows, setRows] = React.useState<GroupRow[]>([])
  const [page, setPage] = React.useState(1)
  const [pageSize] = React.useState(20)
  const [total, setTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [isLoading, setIsLoading] = React.useState(true)
  const [reloadToken, setReloadToken] = React.useState(0)
  const [showCreate, setShowCreate] = React.useState(false)
  const t = useT()
  const router = useRouter()

  const fetchData = React.useCallback(async () => {
    setIsLoading(true)
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('pageSize', String(pageSize))
    if (search) params.set('search', search)
    params.set('sortField', 'createdAt')
    params.set('sortDir', 'desc')
    const result = await apiCall<GroupListResponse>(`critical_management/groups?${params.toString()}`)
    if (result.ok && result.data) {
      setRows((result.data.items ?? []).map(mapApiItem).filter(Boolean) as GroupRow[])
      setTotal(result.data.total ?? 0)
      setTotalPages(result.data.totalPages ?? 1)
    }
    setIsLoading(false)
  }, [page, pageSize, search, reloadToken])

  React.useEffect(() => { fetchData() }, [fetchData])

  const handleDelete = React.useCallback(async (id: string) => {
    await apiCallOrThrow('critical_management/groups', { method: 'DELETE', body: JSON.stringify({ id }) })
    flash(t('critical_management.groups.deleted', 'Group deleted'), 'success')
    setReloadToken((prev) => prev + 1)
  }, [t])

  const columns = React.useMemo<ColumnDef<GroupRow>[]>(() => [
    { accessorKey: 'name', header: t('critical_management.groups.columns.name', 'Name') },
    { accessorKey: 'description', header: t('critical_management.groups.columns.description', 'Description'), cell: ({ row }) => row.original.description ?? '-' },
    { accessorKey: 'createdAt', header: t('critical_management.groups.columns.createdAt', 'Created'), cell: ({ row }) => formatDate(row.original.createdAt) },
    {
      id: 'actions', header: '',
      cell: ({ row }) => (
        <RowActions id={`group-${row.original.id}`} items={[
          { label: t('common.delete', 'Delete'), onClick: () => handleDelete(row.original.id), variant: 'destructive' },
        ]} />
      ),
    },
  ], [t, handleDelete])

  return (
    <Page>
      <PageBody>
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">{t('critical_management.groups.title', 'Crisis Groups')}</h1>
          <Button onClick={() => setShowCreate(true)}>
            {t('critical_management.groups.create', 'New Group')}
          </Button>
        </div>
        {showCreate && (
          <div className="mb-6 p-4 border rounded-lg bg-gray-50">
            <CrudForm
              title={t('critical_management.groups.createTitle', 'New Group')}
              fields={[
                { name: 'name', label: t('critical_management.groups.form.name', 'Name'), type: 'text' as const, required: true },
                { name: 'description', label: t('critical_management.groups.form.description', 'Description'), type: 'textarea' as const },
              ]}
              submitLabel={t('critical_management.groups.form.submit', 'Create Group')}
              onSubmit={async (values) => {
                await createCrud('critical_management/groups', values)
                flash(t('critical_management.groups.form.success', 'Group created'), 'success')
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
          searchPlaceholder={t('critical_management.groups.searchPlaceholder', 'Search groups...')}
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
