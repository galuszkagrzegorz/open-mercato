import type {
  SearchModuleConfig,
  SearchBuildContext,
  SearchResultPresenter,
  SearchIndexSource,
} from '@open-mercato/shared/modules/search'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'

function pickString(...candidates: Array<unknown>): string | null {
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue
    const trimmed = candidate.trim()
    if (trimmed.length > 0) return trimmed
  }
  return null
}

function snippet(value: unknown, max = 140): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed.length) return undefined
  if (trimmed.length <= max) return trimmed
  return `${trimmed.slice(0, max - 3)}...`
}

function formatSubtitle(...parts: Array<unknown>): string | undefined {
  const text = parts
    .map((part) => (part === null || part === undefined ? '' : String(part)))
    .map((part) => part.trim())
    .filter(Boolean)
  if (text.length === 0) return undefined
  return text.join(' · ')
}

function appendLine(lines: string[], label: string, value: unknown) {
  if (value === null || value === undefined) return
  const text = typeof value === 'string' ? value : String(value)
  if (!text.trim()) return
  lines.push(`${label}: ${text}`)
}

function buildIndexSource(
  presenter: SearchResultPresenter,
  lines: string[],
  ctx: SearchBuildContext,
): SearchIndexSource | null {
  if (!lines.length) return null
  return {
    text: lines,
    presenter,
    checksumSource: { record: ctx.record, customFields: ctx.customFields },
  }
}

export const searchConfig: SearchModuleConfig = {
  entities: [
    {
      entityId: 'critical_management:crisis_event',
      enabled: true,
      priority: 8,
      buildSource: async (ctx) => {
        const { t } = await resolveTranslations()
        const record = ctx.record
        const lines: string[] = []
        appendLine(lines, 'Title', record.title)
        appendLine(lines, 'Description', record.description)
        appendLine(lines, 'Severity', record.severity)
        appendLine(lines, 'Status', record.status)
        appendLine(lines, 'Location', record.location_name)
        const title = pickString(record.title) ?? t('critical_management.search.badge.crisis', 'Crisis')
        return buildIndexSource(
          {
            title: String(title),
            subtitle: formatSubtitle(snippet(record.description), record.severity, record.status),
            icon: 'alert-triangle',
            badge: t('critical_management.search.badge.crisis', 'Crisis'),
          },
          lines,
          ctx,
        )
      },
      formatResult: async (ctx) => {
        const { t } = await resolveTranslations()
        const record = ctx.record
        const title = pickString(record.title) ?? t('critical_management.search.badge.crisis', 'Crisis')
        return {
          title: String(title),
          subtitle: formatSubtitle(snippet(record.description), record.severity, record.status),
          icon: 'alert-triangle',
          badge: t('critical_management.search.badge.crisis', 'Crisis'),
        }
      },
      resolveUrl: async (ctx) => `/backend/critical_management/crises/${encodeURIComponent(String(ctx.record.id))}`,
      fieldPolicy: {
        searchable: ['title', 'description', 'location_name', 'severity', 'status'],
      },
    },
    {
      entityId: 'critical_management:crisis_task',
      enabled: true,
      priority: 6,
      buildSource: async (ctx) => {
        const { t } = await resolveTranslations()
        const record = ctx.record
        const lines: string[] = []
        appendLine(lines, 'Title', record.title)
        appendLine(lines, 'Description', record.description)
        appendLine(lines, 'Priority', record.priority)
        appendLine(lines, 'Status', record.status)
        const title = pickString(record.title) ?? t('critical_management.search.badge.task', 'Task')
        return buildIndexSource(
          {
            title: String(title),
            subtitle: formatSubtitle(snippet(record.description), record.priority),
            icon: 'check-square',
            badge: t('critical_management.search.badge.task', 'Task'),
          },
          lines,
          ctx,
        )
      },
      formatResult: async (ctx) => {
        const { t } = await resolveTranslations()
        const record = ctx.record
        const title = pickString(record.title) ?? t('critical_management.search.badge.task', 'Task')
        return {
          title: String(title),
          subtitle: formatSubtitle(snippet(record.description), record.priority),
          icon: 'check-square',
          badge: t('critical_management.search.badge.task', 'Task'),
        }
      },
      resolveUrl: async (ctx) => `/backend/critical_management/tasks`,
      fieldPolicy: {
        searchable: ['title', 'description', 'priority', 'status'],
      },
    },
    {
      entityId: 'critical_management:crisis_document',
      enabled: true,
      priority: 5,
      buildSource: async (ctx) => {
        const { t } = await resolveTranslations()
        const record = ctx.record
        const lines: string[] = []
        appendLine(lines, 'Title', record.title)
        appendLine(lines, 'Description', record.description)
        appendLine(lines, 'Type', record.document_type)
        const title = pickString(record.title) ?? t('critical_management.search.badge.document', 'Document')
        return buildIndexSource(
          {
            title: String(title),
            subtitle: formatSubtitle(snippet(record.description), record.document_type),
            icon: 'file-text',
            badge: t('critical_management.search.badge.document', 'Document'),
          },
          lines,
          ctx,
        )
      },
      formatResult: async (ctx) => {
        const { t } = await resolveTranslations()
        const record = ctx.record
        const title = pickString(record.title) ?? t('critical_management.search.badge.document', 'Document')
        return {
          title: String(title),
          subtitle: formatSubtitle(snippet(record.description), record.document_type),
          icon: 'file-text',
          badge: t('critical_management.search.badge.document', 'Document'),
        }
      },
      resolveUrl: async (ctx) => `/backend/critical_management/documents`,
      fieldPolicy: {
        searchable: ['title', 'description', 'document_type', 'file_name'],
      },
    },
  ],
}

export default searchConfig
export const config = searchConfig
