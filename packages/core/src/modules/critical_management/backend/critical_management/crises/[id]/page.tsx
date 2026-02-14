"use client"

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { Button } from '@open-mercato/ui/primitives/button'
import { Spinner } from '@open-mercato/ui/primitives/spinner'
import { flash } from '@open-mercato/ui/backend/FlashMessages'
import { apiCall, apiCallOrThrow } from '@open-mercato/ui/backend/utils/apiCall'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { LoadingMessage, ErrorMessage } from '@open-mercato/ui/backend/detail'

type CrisisDetail = {
  id: string
  title: string
  description?: string | null
  severity?: string | null
  status?: string | null
  locationLat?: number | null
  locationLng?: number | null
  locationName?: string | null
  startDate?: string | null
  endDate?: string | null
  commanderUserId?: string | null
  createdAt?: string | null
}

type TaskRow = {
  id: string
  title: string
  status: string
  priority: string
  assignedToUserId?: string | null
  dueDate?: string | null
}

type ReportRow = {
  id: string
  title: string
  reportType: string
  createdAt?: string | null
}

type MapMarkerRow = {
  id: string
  label: string
  markerType: string
  latitude: number
  longitude: number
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

type SectionKey = 'overview' | 'tasks' | 'reports' | 'map'

export default function CrisisDetailPage({ params }: { params?: { id?: string } }) {
  const id = params?.id
  const t = useT()
  const router = useRouter()
  const [crisis, setCrisis] = React.useState<CrisisDetail | null>(null)
  const [tasks, setTasks] = React.useState<TaskRow[]>([])
  const [reports, setReports] = React.useState<ReportRow[]>([])
  const [markers, setMarkers] = React.useState<MapMarkerRow[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [activeTab, setActiveTab] = React.useState<SectionKey>('overview')

  React.useEffect(() => {
    if (!id) return
    setIsLoading(true)
    Promise.all([
      apiCall<{ items?: Array<Record<string, unknown>> }>(`critical_management/crises?id=${id}`),
      apiCall<{ items?: Array<Record<string, unknown>> }>(`critical_management/tasks?crisisId=${id}&pageSize=100`),
      apiCall<{ items?: Array<Record<string, unknown>> }>(`critical_management/reports?crisisId=${id}&pageSize=100`),
      apiCall<{ items?: Array<Record<string, unknown>> }>(`critical_management/map_markers?crisisId=${id}&pageSize=100`),
    ]).then(([crisisRes, tasksRes, reportsRes, markersRes]) => {
      if (crisisRes.ok && crisisRes.data?.items?.length) {
        const item = crisisRes.data.items[0]
        setCrisis({
          id: String(item.id ?? ''),
          title: String(item.title ?? ''),
          description: item.description as string | null,
          severity: item.severity as string | null,
          status: item.status as string | null,
          locationLat: item.location_lat as number | null,
          locationLng: item.location_lng as number | null,
          locationName: item.location_name as string | null,
          startDate: item.start_date as string | null,
          endDate: item.end_date as string | null,
          commanderUserId: item.commander_user_id as string | null,
          createdAt: item.created_at as string | null,
        })
      } else {
        setError(t('critical_management.crises.notFound', 'Crisis not found'))
      }
      if (tasksRes.ok && tasksRes.data?.items) {
        setTasks(tasksRes.data.items.map((taskItem) => ({
          id: String(taskItem.id ?? ''),
          title: String(taskItem.title ?? ''),
          status: String(taskItem.status ?? 'pending'),
          priority: String(taskItem.priority ?? 'medium'),
          assignedToUserId: taskItem.assigned_to_user_id as string | null,
          dueDate: taskItem.due_date as string | null,
        })))
      }
      if (reportsRes.ok && reportsRes.data?.items) {
        setReports(reportsRes.data.items.map((reportItem) => ({
          id: String(reportItem.id ?? ''),
          title: String(reportItem.title ?? ''),
          reportType: String(reportItem.report_type ?? 'situation'),
          createdAt: reportItem.created_at as string | null,
        })))
      }
      if (markersRes.ok && markersRes.data?.items) {
        setMarkers(markersRes.data.items.map((markerItem) => ({
          id: String(markerItem.id ?? ''),
          label: String(markerItem.label ?? ''),
          markerType: String(markerItem.marker_type ?? 'incident'),
          latitude: Number(markerItem.latitude ?? 0),
          longitude: Number(markerItem.longitude ?? 0),
        })))
      }
      setIsLoading(false)
    })
  }, [id, t])

  const handleDelete = React.useCallback(async () => {
    if (!id) return
    await apiCallOrThrow('critical_management/crises', {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    })
    flash(t('critical_management.crises.deleted', 'Crisis deleted'), 'success')
    router.push('/backend/critical_management/crises')
  }, [id, t, router])

  if (isLoading) return <LoadingMessage />
  if (error || !crisis) return <ErrorMessage message={error ?? t('critical_management.crises.notFound', 'Crisis not found')} />

  const tabs = [
    { id: 'overview' as const, label: t('critical_management.crises.tabs.overview', 'Overview') },
    { id: 'tasks' as const, label: t('critical_management.crises.tabs.tasks', 'Tasks') + ` (${tasks.length})` },
    { id: 'reports' as const, label: t('critical_management.crises.tabs.reports', 'Reports') + ` (${reports.length})` },
    { id: 'map' as const, label: t('critical_management.crises.tabs.map', 'Map') + ` (${markers.length})` },
  ]

  return (
    <Page>
      <PageBody>
        <div className="flex items-center justify-between mb-6">
          <div>
            <Link href="/backend/critical_management/crises" className="text-sm text-gray-500 hover:underline">
              {t('critical_management.crises.backToList', 'Back to Crises')}
            </Link>
            <h1 className="text-2xl font-bold mt-1">{crisis.title}</h1>
            <div className="flex gap-2 mt-2">
              {severityBadge(crisis.severity)}
              {statusBadge(crisis.status)}
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleDelete}>
              {t('common.delete', 'Delete')}
            </Button>
          </div>
        </div>

        <div className="border-b mb-4">
          <nav className="flex gap-4">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`pb-2 px-1 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">{t('critical_management.crises.form.description', 'Description')}</label>
                <p className="mt-1">{crisis.description ?? '-'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">{t('critical_management.crises.form.locationName', 'Location')}</label>
                <p className="mt-1">{crisis.locationName ?? '-'}</p>
              </div>
              {(crisis.locationLat != null && crisis.locationLng != null) && (
                <div>
                  <label className="text-sm font-medium text-gray-500">{t('critical_management.crises.detail.coordinates', 'Coordinates')}</label>
                  <p className="mt-1">{crisis.locationLat}, {crisis.locationLng}</p>
                </div>
              )}
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">{t('critical_management.crises.form.startDate', 'Start Date')}</label>
                <p className="mt-1">{formatDate(crisis.startDate)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">{t('critical_management.crises.form.endDate', 'End Date')}</label>
                <p className="mt-1">{formatDate(crisis.endDate)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">{t('critical_management.crises.columns.createdAt', 'Created')}</label>
                <p className="mt-1">{formatDate(crisis.createdAt)}</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'tasks' && (
          <div>
            <div className="flex justify-end mb-3">
              <Button size="sm" asChild>
                <Link href={`/backend/critical_management/tasks?crisisId=${id}`}>
                  {t('critical_management.tasks.viewAll', 'View All Tasks')}
                </Link>
              </Button>
            </div>
            {tasks.length === 0 ? (
              <p className="text-gray-500 text-sm">{t('critical_management.crises.detail.noTasks', 'No tasks for this crisis.')}</p>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.tasks.columns.title', 'Title')}</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.tasks.columns.status', 'Status')}</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.tasks.columns.priority', 'Priority')}</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.tasks.columns.dueDate', 'Due Date')}</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {tasks.map((task) => (
                      <tr key={task.id}>
                        <td className="px-4 py-2 text-sm">{task.title}</td>
                        <td className="px-4 py-2 text-sm">{statusBadge(task.status)}</td>
                        <td className="px-4 py-2 text-sm">{severityBadge(task.priority)}</td>
                        <td className="px-4 py-2 text-sm">{formatDate(task.dueDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'reports' && (
          <div>
            {reports.length === 0 ? (
              <p className="text-gray-500 text-sm">{t('critical_management.crises.detail.noReports', 'No reports for this crisis.')}</p>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.reports.columns.title', 'Title')}</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.reports.columns.type', 'Type')}</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.reports.columns.createdAt', 'Created')}</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {reports.map((report) => (
                      <tr key={report.id}>
                        <td className="px-4 py-2 text-sm">{report.title}</td>
                        <td className="px-4 py-2 text-sm">{report.reportType}</td>
                        <td className="px-4 py-2 text-sm">{formatDate(report.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'map' && (
          <div>
            {markers.length === 0 ? (
              <p className="text-gray-500 text-sm">{t('critical_management.crises.detail.noMarkers', 'No map markers for this crisis.')}</p>
            ) : (
              <div className="space-y-4">
                <div className="border rounded-lg overflow-hidden">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.map.columns.label', 'Label')}</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.map.columns.type', 'Type')}</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{t('critical_management.map.columns.coordinates', 'Coordinates')}</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {markers.map((marker) => (
                        <tr key={marker.id}>
                          <td className="px-4 py-2 text-sm">{marker.label}</td>
                          <td className="px-4 py-2 text-sm">{marker.markerType}</td>
                          <td className="px-4 py-2 text-sm">{marker.latitude.toFixed(4)}, {marker.longitude.toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </PageBody>
    </Page>
  )
}
