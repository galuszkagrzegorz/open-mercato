"use client"

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { CrudForm } from '@open-mercato/ui/backend/CrudForm'
import { createCrud } from '@open-mercato/ui/backend/utils/crud'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { flash } from '@open-mercato/ui/backend/FlashMessages'

type CrisisFormValues = {
  title: string
  description?: string
  severity?: string
  status?: string
  locationLat?: string
  locationLng?: string
  locationName?: string
  startDate?: string
  endDate?: string
  commanderUserId?: string
}

export default function CreateCrisisPage() {
  const t = useT()
  const router = useRouter()

  const fields = React.useMemo(() => [
    { name: 'title', label: t('critical_management.crises.form.title', 'Title'), type: 'text' as const, required: true },
    { name: 'description', label: t('critical_management.crises.form.description', 'Description'), type: 'textarea' as const },
    {
      name: 'severity',
      label: t('critical_management.crises.form.severity', 'Severity'),
      type: 'select' as const,
      options: [
        { label: t('critical_management.severity.low', 'Low'), value: 'low' },
        { label: t('critical_management.severity.medium', 'Medium'), value: 'medium' },
        { label: t('critical_management.severity.high', 'High'), value: 'high' },
        { label: t('critical_management.severity.critical', 'Critical'), value: 'critical' },
      ],
    },
    {
      name: 'status',
      label: t('critical_management.crises.form.status', 'Status'),
      type: 'select' as const,
      options: [
        { label: t('critical_management.status.draft', 'Draft'), value: 'draft' },
        { label: t('critical_management.status.active', 'Active'), value: 'active' },
        { label: t('critical_management.status.monitoring', 'Monitoring'), value: 'monitoring' },
        { label: t('critical_management.status.resolved', 'Resolved'), value: 'resolved' },
        { label: t('critical_management.status.closed', 'Closed'), value: 'closed' },
      ],
    },
    { name: 'locationName', label: t('critical_management.crises.form.locationName', 'Location Name'), type: 'text' as const },
    { name: 'locationLat', label: t('critical_management.crises.form.locationLat', 'Latitude'), type: 'text' as const },
    { name: 'locationLng', label: t('critical_management.crises.form.locationLng', 'Longitude'), type: 'text' as const },
    { name: 'startDate', label: t('critical_management.crises.form.startDate', 'Start Date'), type: 'date' as const },
    { name: 'endDate', label: t('critical_management.crises.form.endDate', 'End Date'), type: 'date' as const },
  ], [t])

  const groups = React.useMemo(() => [
    { id: 'basic', label: t('critical_management.crises.form.groups.basic', 'Basic Information'), fieldNames: ['title', 'description', 'severity', 'status'] },
    { id: 'location', label: t('critical_management.crises.form.groups.location', 'Location'), fieldNames: ['locationName', 'locationLat', 'locationLng'] },
    { id: 'timing', label: t('critical_management.crises.form.groups.timing', 'Timing'), fieldNames: ['startDate', 'endDate'] },
  ], [t])

  return (
    <Page>
      <PageBody>
        <CrudForm<CrisisFormValues>
          title={t('critical_management.crises.createTitle', 'New Crisis Event')}
          backHref="/backend/critical_management/crises"
          fields={fields}
          groups={groups}
          initialValues={{ severity: 'medium', status: 'draft' }}
          submitLabel={t('critical_management.crises.form.submit', 'Create Crisis')}
          cancelHref="/backend/critical_management/crises"
          onSubmit={async (values) => {
            const payload: Record<string, unknown> = { title: values.title }
            if (values.description) payload.description = values.description
            if (values.severity) payload.severity = values.severity
            if (values.status) payload.status = values.status
            if (values.locationName) payload.locationName = values.locationName
            if (values.locationLat) payload.locationLat = parseFloat(values.locationLat)
            if (values.locationLng) payload.locationLng = parseFloat(values.locationLng)
            if (values.startDate) payload.startDate = values.startDate
            if (values.endDate) payload.endDate = values.endDate

            const { result: created } = await createCrud<{ id?: string }>('critical_management/crises', payload)
            const newId = created && typeof created.id === 'string' ? created.id : null
            flash(t('critical_management.crises.form.success', 'Crisis created'), 'success')
            if (newId) router.push(`/backend/critical_management/crises/${newId}`)
            else router.push('/backend/critical_management/crises')
          }}
        />
      </PageBody>
    </Page>
  )
}
