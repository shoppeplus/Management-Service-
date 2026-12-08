import { createContext, useContext, useMemo } from 'react'
import type { Customer, CustomerInput, InboxData } from '../types/inbox'
import type { OperationsData, OperationsService } from '../types/operations'

export interface OperationsContextValue {
  inbox: InboxData
  data: OperationsData
  service: OperationsService
  busy: boolean
  run: (action: () => Promise<OperationsData>, success?: string) => Promise<OperationsData>
  saveCustomer: (id: string | null, input: CustomerInput) => Promise<Customer>
  refresh: () => Promise<void>
  notify: (text: string, kind?: 'success' | 'error') => void
}
export type OperationsStateValue = Pick<OperationsContextValue, 'inbox' | 'data' | 'busy'>
export type OperationsActionsValue = Pick<
  OperationsContextValue,
  'service' | 'run' | 'saveCustomer' | 'refresh' | 'notify'
>

export const OperationsStateContext = createContext<OperationsStateValue | null>(null)
export const OperationsActionsContext = createContext<OperationsActionsValue | null>(null)
export const OperationsContext = createContext<OperationsContextValue | null>(null)

export function useOperationsActions() {
  const actions = useContext(OperationsActionsContext)
  if (!actions) throw new Error('OperationsProvider is required')
  return actions
}

export function useOperations() {
  const state = useContext(OperationsStateContext)
  const actions = useContext(OperationsActionsContext)
  const legacy = useContext(OperationsContext)
  const value = useMemo(() => {
    if (state && actions) return { ...state, ...actions }
    return legacy
  }, [actions, legacy, state])
  if (!value) throw new Error('OperationsProvider is required')
  return value
}
