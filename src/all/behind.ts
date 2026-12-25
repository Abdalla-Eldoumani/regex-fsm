import type { Built } from '@/build/machines'

export type Which = 'nfa' | 'dfa' | 'smallest'

export interface Pick {
  which: Which
  id: string
}

// The states of all three machines that go together with one of them.
export function behind({ sets, groups }: Built, { which, id }: Pick): Record<Which, string[]> {
  const dfa =
    which === 'dfa' ? [id]
    : which === 'smallest' ? [...(groups.get(id) ?? [])]
    : [...sets].filter(([, set]) => set.includes(id)).map(([state]) => state)
  return {
    nfa: which === 'nfa' ? [id] : [...new Set(dfa.flatMap(state => sets.get(state) ?? []))],
    dfa,
    smallest: which === 'smallest' ? [id] : [...groups].filter(([, members]) => members.some(m => dfa.includes(m))).map(([state]) => state),
  }
}
