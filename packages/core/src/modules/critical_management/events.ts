import { createModuleEvents } from '@open-mercato/shared/modules/events'

const events = [
  // Crisis Events
  { id: 'critical_management.crisis.created', label: 'Crisis Created', entity: 'crisis', category: 'crud' },
  { id: 'critical_management.crisis.updated', label: 'Crisis Updated', entity: 'crisis', category: 'crud' },
  { id: 'critical_management.crisis.deleted', label: 'Crisis Deleted', entity: 'crisis', category: 'crud' },

  // Groups
  { id: 'critical_management.group.created', label: 'Group Created', entity: 'group', category: 'crud' },
  { id: 'critical_management.group.updated', label: 'Group Updated', entity: 'group', category: 'crud' },
  { id: 'critical_management.group.deleted', label: 'Group Deleted', entity: 'group', category: 'crud' },

  // Group Members
  { id: 'critical_management.group_member.created', label: 'Group Member Added', entity: 'group_member', category: 'crud' },
  { id: 'critical_management.group_member.deleted', label: 'Group Member Removed', entity: 'group_member', category: 'crud' },

  // Tasks
  { id: 'critical_management.task.created', label: 'Task Created', entity: 'task', category: 'crud' },
  { id: 'critical_management.task.updated', label: 'Task Updated', entity: 'task', category: 'crud' },
  { id: 'critical_management.task.deleted', label: 'Task Deleted', entity: 'task', category: 'crud' },

  // Documents
  { id: 'critical_management.document.created', label: 'Document Created', entity: 'document', category: 'crud' },
  { id: 'critical_management.document.updated', label: 'Document Updated', entity: 'document', category: 'crud' },
  { id: 'critical_management.document.deleted', label: 'Document Deleted', entity: 'document', category: 'crud' },

  // Reports
  { id: 'critical_management.report.created', label: 'Report Created', entity: 'report', category: 'crud' },
  { id: 'critical_management.report.updated', label: 'Report Updated', entity: 'report', category: 'crud' },
  { id: 'critical_management.report.deleted', label: 'Report Deleted', entity: 'report', category: 'crud' },

  // Map Markers
  { id: 'critical_management.map_marker.created', label: 'Map Marker Created', entity: 'map_marker', category: 'crud' },
  { id: 'critical_management.map_marker.updated', label: 'Map Marker Updated', entity: 'map_marker', category: 'crud' },
  { id: 'critical_management.map_marker.deleted', label: 'Map Marker Deleted', entity: 'map_marker', category: 'crud' },

  // Lifecycle
  { id: 'critical_management.crisis.activated', label: 'Crisis Activated', entity: 'crisis', category: 'lifecycle' },
  { id: 'critical_management.crisis.resolved', label: 'Crisis Resolved', entity: 'crisis', category: 'lifecycle' },
  { id: 'critical_management.crisis.closed', label: 'Crisis Closed', entity: 'crisis', category: 'lifecycle' },
] as const

export const eventsConfig = createModuleEvents({
  moduleId: 'critical_management',
  events,
})

export const emitCriticalManagementEvent = eventsConfig.emit

export type CriticalManagementEventId = typeof events[number]['id']

export default eventsConfig
