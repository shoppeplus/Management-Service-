import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))

export function dependency(file, source) {
  if (!source || typeof source !== 'string') return
  const spec = source.split(/[?#]/, 1)[0]
  const target = spec.startsWith('@/')
    ? path.resolve(root, 'src', spec.slice(2))
    : spec.startsWith('.')
      ? path.resolve(path.dirname(file), spec)
      : spec.startsWith('/src/')
        ? path.resolve(root, spec.slice(1))
        : undefined
  if (!target) return
  const [tier, folder, feature] = path.relative(root, file).split(path.sep)
  const [other, area, name, ...entry] = path.relative(root, target).split(path.sep)
  if (area !== 'modules' || !name) return
  const shared = tier === 'src' && ['lib', 'components', 'services', 'types'].includes(folder)
  if (!shared && (folder !== 'modules' || (tier === other && feature === name))) return
  const allowed =
    tier === other &&
    !shared &&
    entry.length === 1 &&
    (tier === 'server' ? /^(service|types)\.mjs$/ : /^(service|types)(?:\.ts)?$/).test(entry[0])
  return { allowed, from: tier + '/' + feature, to: other + '/' + name }
}

export const boundaryRule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      private:
        'Only import types or service from other modules. Shared layers cannot depend on features.',
    },
  },
  create(context) {
    const check = (node) => {
      if (dependency(context.filename, node.source?.value)?.allowed === false)
        context.report({ node, messageId: 'private' })
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    }
  },
}

export function cycleIn(graph) {
  const complete = new Set()
  const stack = []
  function visit(key) {
    if (complete.has(key)) return
    const index = stack.indexOf(key)
    if (index >= 0) return [...stack.slice(index), key]
    stack.push(key)
    for (const next of graph.get(key) ?? []) {
      const loop = visit(next)
      if (loop) return loop
    }
    stack.pop()
    complete.add(key)
  }
  for (const key of graph.keys()) {
    const loop = visit(key)
    if (loop) return loop
  }
}
