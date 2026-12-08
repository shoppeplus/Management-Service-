import type { EmployeeDetail } from '../types'

export type ProfileTab = 'overview' | 'work' | 'performance' | 'access' | 'activity'

interface ProfileUser {
  id: string
  name: string
  email: string | null
  role: string
  active: boolean
  isOnline: boolean
  lastActivityAt: string | null
  permissions?: string[]
}

interface ProfileSession {
  actor: { userId: string; tenantId: string; role: string }
  user: { id: string; name: string; email: string | null; role: string }
  tenant: { id: string; name: string }
  permissions: string[]
}

interface ProfileActivity {
  id: string
  kind: 'login' | 'action'
  action: string
  entityId: string | null
  description: string | null
  succeeded: boolean | null
  createdAt: string
  actorName?: string | null
  performedByTarget?: boolean
}

interface ProfileAssignment {
  id: string
  userId: string
  userName: string
  userRole: string
  userActive: boolean
  leaderId: string
  leaderName: string
}

interface ProfileScope {
  id: string
  category: string
}

export interface ProfileData {
  user: ProfileUser
  session: ProfileSession
  detail: EmployeeDetail
  activities: ProfileActivity[]
  assignments: ProfileAssignment[]
  scopes: ProfileScope[]
  permissionCatalog: { permissions: string[]; defaults: Record<string, string[]> }
}

export type Translate = (vi: string, en: string) => string
