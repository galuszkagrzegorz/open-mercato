import type { ModuleInfo } from '@open-mercato/shared/modules/registry'
import './commands'

export const metadata: ModuleInfo = {
  name: 'critical_management',
  title: 'Critical Management',
  version: '0.1.0',
  description: 'Crisis management with groups, tasks, documents, map markers, and reporting.',
  author: 'Open Mercato Team',
  license: 'Proprietary',
  ejectable: true,
}

export { features } from './acl'
