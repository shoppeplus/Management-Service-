// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import OperationsProvider from './OperationsProvider'
import { useOperationsActions } from '../../lib/operationsContext'

afterEach(cleanup)

describe('OperationsProvider action context', () => {
  it('keeps action-only consumers mounted across state refreshes', async () => {
    let renders = 0
    let refresh: (() => Promise<void>) | undefined
    function Probe() {
      renders += 1
      refresh = useOperationsActions().refresh
      return <span>Action consumer</span>
    }

    render(
      <OperationsProvider>
        <Probe />
      </OperationsProvider>,
    )
    await screen.findByText('Action consumer')
    await waitFor(() => expect(refresh).toBeDefined())
    const initialRenders = renders

    await act(async () => {
      await refresh?.()
    })

    expect(renders).toBe(initialRenders)
  })
})
