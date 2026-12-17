import { registerHooks } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const installDir = process.env.DSH_INSTALL_DIR
const profileDir = process.env.DSH_PROFILE_DIR
const packagesDir = path.resolve(installDir, '..')
const dshNodeModules = path.resolve(packagesDir, '..')
const profileNodeModules = path.join(profileDir, 'node_modules')

function conditionalTarget(target) {
  if (typeof target === 'string') return target
  if (!target || typeof target !== 'object') return undefined
  return conditionalTarget(target.import ?? target.node ?? target.default ?? target.require)
}

function resolvePackageAt(root, name, subpath) {
  const packageDir = path.join(root, name)
  const packageJson = path.join(packageDir, 'package.json')
  if (!existsSync(packageJson)) return undefined
  try {
    const pkg = JSON.parse(readFileSync(packageJson, 'utf8'))
    const exp = pkg.exports
    if (exp && typeof exp === 'object' && !Array.isArray(exp) && Object.keys(exp).some((k) => k.startsWith('.'))) {
      const entry = exp[subpath]
      const target = conditionalTarget(entry)
      if (target) return pathToFileURL(path.join(packageDir, target)).href
      if (entry) return undefined
    } else if (subpath === '.') {
      const target = conditionalTarget(exp) ?? pkg.module ?? pkg.main ?? 'index.js'
      return pathToFileURL(path.join(packageDir, target)).href
    }
    return undefined
  } catch {
    return undefined
  }
}

function packageNameOf(specifier) {
  return specifier.startsWith('@')
    ? specifier.split('/').slice(0, 2).join('/')
    : specifier.split('/')[0]
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') || specifier.startsWith('file:') || specifier.startsWith('node:')) {
      return nextResolve(specifier, context)
    }
    const name = packageNameOf(specifier)
    const rest = specifier.slice(name.length)
    const subpath = rest === '' ? '.' : './' + rest.replace(/^\/+/, '')
    const roots = []
    if (context.parentURL?.startsWith('file:')) {
      let current = path.dirname(fileURLToPath(context.parentURL))
      for (let i = 0; i < 16; i++) {
        roots.push(path.join(current, 'node_modules'))
        const parent = path.dirname(current)
        if (parent === current) break
        current = parent
      }
    }
    roots.push(dshNodeModules, profileNodeModules)
    for (const root of roots) {
      const url = resolvePackageAt(root, name, subpath)
      if (url) return { url, shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
})
