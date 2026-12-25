import { useMemo } from 'react'
import type { Machine } from '@/build/machines'
import { rowLayout } from '@/map/layout'
import { machineOf, type Drawing } from './drawing'

export function useDrawn(now: Drawing): Machine {
  return useMemo(() => {
    const machine = machineOf(now)
    return { machine, model: rowLayout(machine), names: new Map(now.states.map(s => [s.id, s.name])) }
  }, [now])
}
