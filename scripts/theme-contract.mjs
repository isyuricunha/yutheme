import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const core = new URL('../styles/yutheme.css', import.meta.url)
const output = new URL('../styles/theme-contract.json', import.meta.url)
const css = readFileSync(core, 'utf8')
const marker = '/* ============================== BASE ============================== */'
if (!css.includes(marker)) throw new Error('Missing CSS token section boundary')
const source = css.split(marker)[0].replace(/\/\*[\s\S]*?\*\//g, '')
function tokens(selector) {
  const start = source.indexOf(selector + ' {')
  if (start < 0) throw new Error('Missing token selector: ' + selector)
  const block = source.slice(start + selector.length + 2).split('}')[0]
  const entries = [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)]
  if (!entries.length) throw new Error('Empty token block: ' + selector)
  return Object.fromEntries(entries.map((m) => [m[1], m[2].trim()]))
}
const base = tokens(":root,\n[data-theme='yu-amoled']")
const themes = {
  dark: { ...base, ...tokens(":root:not([data-theme]),\n[data-theme='yu-dark']") },
  amoled: base,
  graphite: { ...base, ...tokens("[data-theme='yu-graphite']") },
  daylight_apps_only: { ...base, ...tokens("[data-theme='yu-daylight']") },
}
const roleNames = ['yu-bg-canvas', 'yu-bg-panel', 'yu-bg-surface-raised', 'border-default', 'text-primary', 'text-secondary', 'action-primary']
function resolve(theme, name, visited = new Set()) {
  if (visited.has(name)) throw new Error('Cyclic token: ' + name)
  const value = theme[name]
  if (!value) throw new Error('Missing token: ' + name)
  const alias = /^var\(--([\w-]+)\)$/.exec(value)
  return alias ? resolve(theme, alias[1], new Set([...visited, name])) : value
}
const requiredRoles = Object.fromEntries(Object.entries(themes).map(([name, values]) => [
  name, Object.fromEntries(roleNames.map((key) => [key, resolve(values, key)]))
]))
// Independent regression anchor: the approved default must never silently become
// true black or the old gold/brown look; changing it requires a design decision.
if (requiredRoles.dark['yu-bg-canvas'] !== '#17191c' ||
    requiredRoles.dark['yu-bg-panel'] !== '#0f1113' ||
    requiredRoles.dark['action-primary'] !== '#46c2b3') {
  throw new Error('Approved 2.8.1 Dark palette changed; update the design contract intentionally')
}
const metadata = {
  "fonts": {
    "sans": "Geist",
    "mono": "Geist Mono",
    "bodyWeight": 400,
    "uiWeight": 500,
    "displayWeights": [
      400,
      500
    ],
    "displayTracking": "-0.03em"
  },
  "shape": {
    "borderWidth": "0.5px",
    "radius": {
      "sm": 4,
      "md": 8,
      "lg": 12,
      "xl": 16,
      "window": 14,
      "panel": 20,
      "pill": 999
    }
  },
  "motion": {
    "ease": "cubic-bezier(0.2, 0, 0, 1)",
    "easeShimmer": "cubic-bezier(0.4, 0, 0.2, 1)",
    "fastMs": 160,
    "liftMs": 220,
    "liftPx": 3,
    "entranceMs": 900,
    "entranceStaggerMs": 100,
    "entranceFrom": {
      "y": 12,
      "blur": 6
    },
    "popInMs": 160,
    "shimmerMs": {
      "neutral": 3600,
      "gold": 6000,
      "agent": 2800
    },
    "shimmerRestFrom": 0.65,
    "skeletonMs": 1400,
    "pulseMs": 2400,
    "sheenMs": 5000,
    "glowMs": 9000,
    "caretMs": 1100
  },
  "optionalEffects": {
    "starfieldDepth": {
      "import": "@isyuricunha/yutheme/effects/starfield",
      "export": "mountStarfieldDepth",
      "optIn": true,
      "automaticallyEnabled": false,
      "stars": 180,
      "depth": "0.15 + random() * 0.9",
      "perFrameTravel": "(0.12 + z * 0.8) * size * speed",
      "radius": "(0.35 + z * 1.3) * size",
      "opacity": "(0.1 + z * 0.4) * intensity",
      "backgroundTrailAlpha": 0.72,
      "scheduler": "requestAnimationFrame",
      "fixedDurationMs": null,
      "reducedMotion": "static frame"
    }
  }
}
const contract = {
  $comment: 'Generated from styles/yutheme.css. Do not edit generated palette values. Design version is independent of the npm package version. CSS aliases are symbolic in themes, resolved in requiredRoles.',
  name: 'YuTheme',
  version: '2.8.1',
  cssSha256: createHash('sha256').update(css).digest('hex'),
  defaultTheme: 'dark',
  themeAttributeValues: { Dark: 'yu-dark', AMOLED: 'yu-amoled', Graphite: 'yu-graphite', White: 'yu-daylight' },
  selectors: { dark: [null, 'yu-dark'], amoled: ['yu-amoled'], graphite: ['yu-graphite'], daylight_apps_only: ['yu-daylight'] },
  newConsumerPolicy: 'Use Dark unless the user explicitly requests another supported variant. AMOLED and Graphite are compatibility choices, not substitutes for Dark. Eclipse describes the charcoal/teal palette adopted into Dark; do not invent a selector.',
  ...metadata,
  themes,
  requiredRoles,
}
const serialized = JSON.stringify(contract, null, 2) + '\n'
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8') !== serialized) throw new Error('Theme contract is stale; run pnpm theme:generate')
  console.log('YuTheme ' + contract.version + ' contract OK: ' + contract.cssSha256)
} else {
  writeFileSync(output, serialized)
  console.log('Generated ' + fileURLToPath(output))
}
