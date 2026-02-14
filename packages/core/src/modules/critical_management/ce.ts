import type { CustomEntitySpec } from '@open-mercato/shared/modules/entities'

const systemEntities: CustomEntitySpec[] = [
  {
    id: 'critical_management:crisis_event',
    label: 'Crisis Event',
    description: 'A crisis or emergency event requiring coordinated response.',
    labelField: 'title',
    showInSidebar: false,
    fields: [],
  },
  {
    id: 'critical_management:crisis_group',
    label: 'Crisis Group',
    description: 'A team or group assigned to crisis management.',
    labelField: 'name',
    showInSidebar: false,
    fields: [],
  },
  {
    id: 'critical_management:crisis_task',
    label: 'Crisis Task',
    description: 'A task or action item within a crisis response.',
    labelField: 'title',
    showInSidebar: false,
    fields: [],
  },
  {
    id: 'critical_management:crisis_document',
    label: 'Crisis Document',
    description: 'A document associated with crisis management.',
    labelField: 'title',
    showInSidebar: false,
    fields: [],
  },
  {
    id: 'critical_management:crisis_report',
    label: 'Crisis Report',
    description: 'A situation or progress report for a crisis event.',
    labelField: 'title',
    showInSidebar: false,
    fields: [],
  },
]

export const entities = systemEntities
export default systemEntities
