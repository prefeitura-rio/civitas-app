import {
  canViewAnyTicketScreen,
  canViewTicketScreen,
  type TicketModulePermissionsMeOut,
} from '@/http/tickets/ticket-module-permissions-me'

import type { Module, ModuleWithChildren, SidebarModule } from './constants'
import { isModuleWithChildren } from './constants'

function moduleTicketScreenVisible(
  mod: Pick<Module, 'ticketScreenCode' | 'ticketScreenCodes' | 'developerOnly'>,
  permissions: TicketModulePermissionsMeOut | undefined,
  permissionsResolved: boolean,
): boolean {
  if (mod.developerOnly) {
    if (!permissionsResolved || permissions?.role !== 'Desenvolvedor') {
      return false
    }
  }
  if (mod.ticketScreenCodes?.length) {
    if (!permissionsResolved) return false
    return canViewAnyTicketScreen(permissions, mod.ticketScreenCodes)
  }
  if (mod.ticketScreenCode) {
    if (!permissionsResolved) return false
    return canViewTicketScreen(permissions, mod.ticketScreenCode)
  }
  return true
}

function childVisible(
  child: Module,
  permissions: TicketModulePermissionsMeOut | undefined,
  permissionsResolved: boolean,
): boolean {
  return moduleTicketScreenVisible(child, permissions, permissionsResolved)
}

export function filterChamadosSidebarModules(
  modules: SidebarModule[],
  permissions: TicketModulePermissionsMeOut | undefined,
  permissionsResolved: boolean,
): SidebarModule[] {
  return modules
    .map((m) => {
      if (isModuleWithChildren(m)) {
        const mw = m as ModuleWithChildren
        if (
          mw.developerOnly ||
          mw.ticketScreenCode ||
          mw.ticketScreenCodes?.length
        ) {
          if (
            !moduleTicketScreenVisible(mw, permissions, permissionsResolved)
          ) {
            return null
          }
        }
        const filteredChildren = mw.children.filter((child) =>
          childVisible(child, permissions, permissionsResolved),
        )
        return { ...mw, children: filteredChildren } as ModuleWithChildren
      }
      const mod = m as Module
      if (
        mod.developerOnly ||
        mod.ticketScreenCode ||
        mod.ticketScreenCodes?.length
      ) {
        if (!moduleTicketScreenVisible(mod, permissions, permissionsResolved)) {
          return null
        }
      }
      return mod
    })
    .filter((m): m is SidebarModule => m != null)
}
