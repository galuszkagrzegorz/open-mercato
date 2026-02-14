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
import type { FilterDef, FilterValues } from '@open-mercato/ui/backend/FilterBar'

type DocumentRow = {
  id: string
  title: string
  description?: string | null
  documentType?: string | null
  fileName?: string | null
  fileSize?: number | null
  createdAt?: string | null
}

type DocumentListResponse = {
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

function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function mapApiItem(item: Record<string, unknown>): DocumentRow | null {
  const id = typeof item.id === 'string' ? item.id : null
  if (!id) return null
  return {
    id,
    title: typeof item.title === 'string' ? item.title : '',
    description: typeof item.description === 'string' ? item.description : null,
    documentType: typeof item.document_type === 'string' ? item.document_type : null,
    fileName: typeof item.file_name === 'string' ? item.file_name : null,
    fileSize: typeof item.file_size === 'number' ? item.file_size : null,
    createdAt: typeof item.created_at === 'string' ? item.created_at : null,
  }
}

export default function DocumentsListPage() {
  const [rows, setRows] = React.useState<DocumentRow[]>([])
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
    if (filterValues.documentType) params.set('documentType', String(filterValues.documentType))
    params.set('sortField', 'createdAt')
    params.set('sortDir', 'desc')
    const result = await apiCall<DocumentListResponse>(`critical_management/documents?${params.toString()}`)
    if (result.ok && result.data) {
      setRows((result.data.items ?? []).map(mapApiItem).filter(Boolean) as DocumentRow[])
      setTotal(result.data.total ?? 0)
      setTotalPages(result.data.totalPages ?? 1)
    }
    setIsLoading(false)
  }, [page, pageSize, search, filterValues, reloadToken])

  React.useEffect(() => { fetchData() }, [fetchData])

  const handleDelete = React.useCallback(async (id: string) => {
    await apiCallOrThrow('critical_management/documents', { method: 'DELETE', body: JSON.stringify({ id }) })
    flash(t('critical_management.documents.deleted', 'Document deleted'), 'success')
    setReloadToken((prev) => prev + 1)
  }, [t])

  const columns = React.useMemo<ColumnDef<DocumentRow>[]>(() => [
    { accessorKey: 'title', header: t('critical_management.documents.columns.title', 'Title') },
    { accessorKey: 'documentType', header: t('critical_management.documents.columns.type', 'Type'), cell: ({ row }) => row.original.documentType ?? '-' },
    { accessorKey: 'fileName', header: t('critical_management.documents.columns.fileName', 'File'), cell: ({ row }) => row.original.fileName ?? '-' },
    { accessorKey: 'fileSize', header: t('critical_management.documents.columns.fileSize', 'Size'), cell: ({ row }) => formatFileSize(row.original.fileSize) },
    { accessorKey: 'createdAt', header: t('critical_management.documents.columns.createdAt', 'Created'), cell: ({ row }) => formatDate(row.original.createdAt) },
    {
      id: 'actions', header: '',
      cell: ({ row }) => (
        <RowActions id={`doc-${row.original.id}`} items={[
          { label: t('common.delete', 'Delete'), onClick: () => handleDelete(row.original.id), variant: 'destructive' },
        ]} />
      ),
    },
  ], [t, handleDelete])

  const filters = React.useMemo<FilterDef[]>(() => [
    {
      id: 'documentType', label: t('critical_management.documents.filters.type', 'Type'), type: 'select' as const,
      options: [
        { label: t('critical_management.documentType.report', 'Report'), value: 'report' },
        { label: t('critical_management.documentType.procedure', 'Procedure'), value: 'procedure' },
        { label: t('critical_management.documentType.map', 'Map'), value: 'map' },
        { label: t('critical_management.documentType.evidence', 'Evidence'), value: 'evidence' },
        { label: t('critical_management.documentType.other', 'Other'), value: 'other' },
      ],
    },
  ], [t])

  return (
    <Page>
      <PageBody>
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">{t('critical_management.documents.title', 'Crisis Documents')}</h1>
          <Button onClick={() => setShowCreate(true)}>
            {t('critical_management.documents.create', 'New Document')}
          </Button>
        </div>
        {showCreate && (
          <div className="mb-6 p-4 border rounded-lg bg-gray-50">
            <CrudForm
              title={t('critical_management.documents.createTitle', 'New Document')}
              fields={[
                { name: 'title', label: t('critical_management.documents.form.title', 'Title'), type: 'text' as const, required: true },
                { name: 'description', label: t('critical_management.documents.form.description', 'Description'), type: 'textarea' as const },
                {
                  name: 'documentType', label: t('critical_management.documents.form.type', 'Type'), type: 'select' as const,
                  options: [
                    { label: 'Report', value: 'report' }, { label: 'Procedure', value: 'procedure' },
                    { label: 'Map', value: 'map' }, { label: 'Evidence', value: 'evidence' }, { label: 'Other', value: 'other' },
                  ],
                },
                { name: 'fileName', label: t('critical_management.documents.form.fileName', 'File Name'), type: 'text' as const },
              ]}
              initialValues={{ documentType: 'other' }}
              submitLabel={t('critical_management.documents.form.submit', 'Create Document')}
              onSubmit={async (values) => {
                await createCrud('critical_management/documents', values)
                flash(t('critical_management.documents.form.success', 'Document created'), 'success')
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
          searchPlaceholder={t('critical_management.documents.searchPlaceholder', 'Search documents...')}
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
