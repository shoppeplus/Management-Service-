import { access, readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcRoot = path.join(root, 'src')
const sourceExtensions = new Set(['.ts', '.tsx', '.js', '.jsx'])
const codeExtensions = new Set([...sourceExtensions, '.mjs'])
const publicEntries = new Set(['types', 'service', 'domain', 'index'])
const serviceDirectories = [
  'server/modules/facebook-messenger',
  'server/modules/sales',
  'server/modules/employee-overview',
]
const explicitLocFiles = [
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

async function resolveSourceImport(importer, specifier) {
  let base
  if (specifier.startsWith('.')) base = path.resolve(path.dirname(importer), specifier)
  else if (specifier.startsWith('@/')) base = path.resolve(srcRoot, specifier.slice(2))
  else return null
  const candidates = [
    base,
    ...[...sourceExtensions].map((extension) => `${base}${extension}`),
    ...[...sourceExtensions].map((extension) => path.join(base, `index${extension}`)),
  ]
  for (const candidate of candidates) {
    try {
      await access(candidate)
      if ((await stat(candidate)).isFile()) return candidate
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error
    }
  }
  return null
}

function importSpecifiers(source) {
  const specifiers = []
  const staticImports = /\b(?:import|export)\s+(?:(?:[^'";]*?)\s+from\s*)?['"]([^'"]+)['"]/g
  const dynamicImports = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g
  for (const pattern of [staticImports, dynamicImports]) {
    for (const match of source.matchAll(pattern)) specifiers.push(match[1])
  }
  return specifiers
}

function modulePath(file) {
  const relative = path.relative(srcRoot, file).split(path.sep)
  return relative[0] === 'modules' ? relative[1] : null
}

function sharedPath(file) {
  const relative = path.relative(srcRoot, file).split(path.sep)
  return ['components', 'lib', 'services', 'types'].includes(relative[0])
}

function isPublicModuleEntry(file, moduleName) {
  const moduleRoot = path.join(srcRoot, 'modules', moduleName)
  const relative = path.relative(moduleRoot, file)
  return !relative.includes(path.sep) && publicEntries.has(path.basename(file, path.extname(file)))
}

async function verifyImports(errors) {
  const files = (await filesUnder(srcRoot)).filter((file) =>
    sourceExtensions.has(path.extname(file)),
  )
  for (const importer of files) {
    if (isTestFile(importer)) continue
    const source = await readFile(importer, 'utf8')
    for (const specifier of importSpecifiers(source)) {
      const resolved = await resolveSourceImport(importer, specifier)
      if (!resolved) continue
      const targetModule = modulePath(resolved)
      if (!targetModule) continue
      if (sharedPath(importer)) {
        errors.push(`${path.relative(root, importer)} imports a feature module (${specifier})`)
        continue
      }
      const importerModule = modulePath(importer)
      if (
        importerModule &&
        importerModule !== targetModule &&
        !isPublicModuleEntry(resolved, targetModule)
      )
        errors.push(
          `${path.relative(root, importer)} imports internal file ${specifier} from module ${targetModule}`,
        )
    }
  }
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
