import { cycleIn, dependency } from './module-boundaries.mjs'
import ts from 'typescript'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcRoot = path.join(root, 'src')
const sourceExtensions = new Set(['.ts', '.tsx', '.js', '.jsx'])
const codeExtensions = new Set([...sourceExtensions, '.mjs'])
const MAX_MANUAL_CSS_FILES = 5
const MAX_MANUAL_CSS_LOC = 707
const serviceDirectories = [
  'server/modules/facebook-messenger',
  'server/modules/sales',
  'server/modules/employee-overview',
]
const explicitLocFiles = [
  ...[
    'src/components/ConversationList.tsx',
    'src/components/reports/CustomerCareReport.tsx',
    'src/modules/market-intelligence/MarketIntelligencePage.tsx',
    'src/modules/reports/AccountingLedger.tsx',
    'src/modules/reports/JournalEntryForm.tsx',
    'src/modules/reports/JournalList.tsx',
    'src/modules/inventory/ui/forms/DocumentForm.tsx',
    'src/modules/inventory/ui/forms/DocumentLines.tsx',
    'src/data/demo.ts',
  ].map((file) => [file, 400]),

  ['server/facebook-webhook.mjs', 400],
  ['server/facebook-webhook.test.mjs', 400],
  ['scripts/verify-architecture.mjs', 200],
  ['src/App.test.tsx', 400],
  ['src/App.inbox.test.tsx', 400],
  ['src/App.localization.test.tsx', 400],
]

async function filesUnder(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(directory, entry.name)
      if (entry.isDirectory()) return filesUnder(fullPath)
      return [fullPath]
    }),
  )
  return nested.flat()
}

const isTestFile = (file) => /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(file)

async function verifyImports(errors) {
  const graph = new Map()
  for (const folder of [srcRoot, path.join(root, 'server', 'modules')]) {
    const files = (await filesUnder(folder)).filter(
      (f) => codeExtensions.has(path.extname(f)) && !isTestFile(f),
    )
    for (const file of files) {
      const source = await readFile(file, 'utf8')
      for (const { fileName } of ts.preProcessFile(source, true, true).importedFiles) {
        const edge = dependency(file, fileName)
        if (!edge) continue
        if (!edge.allowed)
          errors.push(path.relative(root, file) + ' imports a private module entry ' + fileName)
        if (!graph.has(edge.from)) graph.set(edge.from, new Set())
        graph.get(edge.from).add(edge.to)
      }
    }
  }
  const cycle = cycleIn(graph)
  if (cycle) errors.push('Module cycle ' + cycle.join(' -> '))
}

async function verifyExplicitAny(errors) {
  const files = (await filesUnder(srcRoot)).filter((file) =>
    ['.ts', '.tsx'].includes(path.extname(file)),
  )
  const explicitAny = /:\s*any\b|\bas\s+any\b|<any>/g
  for (const file of files) {
    const source = await readFile(file, 'utf8')
    const matches = [...source.matchAll(explicitAny)]
    const testException =
      isTestFile(file) && /\/\/\s*architecture:allow-explicit-any\b/.test(source)
    if (matches.length && !testException)
      errors.push(
        `${path.relative(root, file)} contains explicit any (${matches.length} occurrence(s))`,
      )
  }
}

async function verifyLineLimits(errors) {
  for (const directory of serviceDirectories) {
    const files = await filesUnder(path.join(root, directory))
    for (const file of files.filter((item) => codeExtensions.has(path.extname(item)))) {
      const source = await readFile(file, 'utf8')
      const lineCount = source.split(/\r?\n/).length - (source.endsWith('\n') ? 1 : 0)
      if (lineCount > 360)
        errors.push(`${path.relative(root, file)} has ${lineCount} LOC (limit 360)`)
    }
  }
  const cssFiles = (await filesUnder(srcRoot)).filter((file) => path.extname(file) === '.css')
  let totalCssLoc = 0
  for (const file of cssFiles) {
    const source = await readFile(file, 'utf8')
    const lineCount = source.split(/\r?\n/).length - (source.endsWith('\n') ? 1 : 0)
    totalCssLoc += lineCount
    if (lineCount > 400)
      errors.push(`${path.relative(root, file)} has ${lineCount} LOC (limit 400)`)
  }
  if (cssFiles.length > MAX_MANUAL_CSS_FILES)
    errors.push(
      `Manual CSS file budget exceeded: ${cssFiles.length} files (limit ${MAX_MANUAL_CSS_FILES})`,
    )
  if (totalCssLoc > MAX_MANUAL_CSS_LOC)
    errors.push(`Manual CSS LOC budget exceeded: ${totalCssLoc} LOC (limit ${MAX_MANUAL_CSS_LOC})`)
  const limitedPaths = [
    ...explicitLocFiles.map(([file, maximum]) => [path.join(root, file), maximum]),
    ...(await filesUnder(path.join(srcRoot, 'test-utils'))).map((file) => [file, 400]),
  ]
  for (const [file, maximum] of limitedPaths) {
    const source = await readFile(file, 'utf8')
    const lineCount = source.split(/\r?\n/).length - (source.endsWith('\n') ? 1 : 0)
    if (lineCount > maximum)
      errors.push(`${path.relative(root, file)} has ${lineCount} LOC (limit ${maximum})`)
  }
}

const errors = []
await Promise.all([verifyImports(errors), verifyExplicitAny(errors), verifyLineLimits(errors)])
if (errors.length) {
  process.stderr.write(`Architecture verification failed with ${errors.length} finding(s):\n`)
  for (const error of errors) process.stderr.write(`- ${error}\n`)
  process.exit(1)
}
process.stdout.write('Architecture verification passed.\n')
