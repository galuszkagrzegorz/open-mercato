import type { ModuleSetupConfig } from '@open-mercato/shared/modules/setup'

export const setup: ModuleSetupConfig = {
  defaultRoleFeatures: {
    admin: [
      'critical_management.*',
      'critical_management.crises.view',
      'critical_management.crises.manage',
      'critical_management.groups.view',
      'critical_management.groups.manage',
      'critical_management.tasks.view',
      'critical_management.tasks.manage',
      'critical_management.documents.view',
      'critical_management.documents.manage',
      'critical_management.reports.view',
      'critical_management.reports.manage',
      'critical_management.map.view',
      'critical_management.map.manage',
    ],
    employee: [
      'critical_management.crises.view',
      'critical_management.groups.view',
      'critical_management.tasks.view',
      'critical_management.tasks.manage',
      'critical_management.documents.view',
      'critical_management.reports.view',
      'critical_management.map.view',
    ],
  },

  seedDefaults: async (_ctx) => {
    // No default seed data required for initial setup
  },

  seedExamples: async (ctx) => {
    const em = ctx.em
    const scope = { tenantId: ctx.tenantId, organizationId: ctx.organizationId }

    const { CrisisEvent } = await import('./data/entities')

    const exampleCrisis = em.create(CrisisEvent, {
      ...scope,
      title: 'Example: Flood Emergency',
      description: 'Sample crisis event for demonstration purposes. A flooding scenario affecting the northern district.',
      severity: 'high',
      status: 'active',
      locationLat: 52.2297,
      locationLng: 21.0122,
      locationName: 'Warsaw, Northern District',
    })

    await em.persistAndFlush(exampleCrisis)
  },
}

export default setup
