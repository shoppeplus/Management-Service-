// @vitest-environment node
import { it, expect } from 'vitest'
import { ESLint } from 'eslint'
import { cycleIn } from '../scripts/module-boundaries.mjs'
it('rejects deep internals after resolution in both source trees', async () => {
  const eslint = new ESLint()
  for (const [filePath, specifier] of [
    ['src/modules/a/ui/sub/page.ts', '../../../b/deep/private'],
    ['src/modules/a/ui/page.tsx', '@/modules/b/domain'],
    ['server/modules/a/nested/deep/route.mjs', '../../../b/queries/private.mjs'],
    ['server/modules/a/x.mjs', '../b/service/index.mjs'],
  ]) {
    const [lint] = await eslint.lintText("export const lazy=()=>import('" + specifier + "')", {
      filePath,
    })
    expect(
      lint.messages.some((m) => m.ruleId === 'architecture/public-entry'),
      specifier,
    ).toBe(true)
  }
  const [allowed] = await eslint.lintText("export { load } from '../../b/service'", {
    filePath: 'src/modules/a/ui/page.ts',
  })
  expect(allowed.errorCount).toBe(0)
})
it('rejects indirect dependencies returning to their source', () => {
  const graph = new Map([
    ['a', new Set(['b'])],
    ['b', new Set(['c'])],
    ['c', new Set(['a'])],
  ])
  expect(cycleIn(graph)).toEqual(['a', 'b', 'c', 'a'])
  graph.delete('c')
  expect(cycleIn(graph)).toBeUndefined()
})
