/**
 * Browser-only, dependency-free verification. Use with page.evaluate(verifyTheme,
 * { contract, theme, tokenMap, rendered }) or call in a real browser directly.
 * Importing this function never changes the consumer's theme or mounts effects.
 */
export function verifyTheme({ contract, theme = 'dark', tokenMap = {}, rendered = [], allowAccent = false }) {
  const expected = contract.requiredRoles[theme]
  const allowed = contract.selectors[theme]
  if (!expected || !allowed) throw new Error('Unknown YuTheme variant: ' + theme)
  if (contract.version !== '2.8.1') throw new Error('Expected YuTheme design contract 2.8.1')
  const root = document.documentElement
  const actualTheme = root.getAttribute('data-theme')
  const failures = []
  if (!allowed.includes(actualTheme)) failures.push('Root theme: expected ' + allowed.join(' / ') + ', got ' + actualTheme)
  if (!allowAccent && root.hasAttribute('data-accent')) failures.push('Unexpected accent override: ' + root.getAttribute('data-accent'))
  const probe = document.createElement('span')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none'
  root.append(probe)
  function normalize(value) {
    if (!value || !CSS.supports('color', value)) return null
    probe.style.color = ''
    probe.style.color = value
    return getComputedStyle(probe).color
  }
  const results = []
  function compare(label, actual, wanted) {
    const a = normalize(actual)
    const b = normalize(wanted)
    const ok = a !== null && b !== null && a === b
    results.push({ label, actual, expected: wanted, ok })
    if (!ok) failures.push(label + ': expected ' + wanted + ', got ' + (actual || '<missing>'))
  }
  try {
    for (const [key, value] of Object.entries(expected)) {
      const cssName = tokenMap[key] || '--' + key
      compare(cssName, getComputedStyle(root).getPropertyValue(cssName).trim(), value)
    }
    // A token-only check is not proof that visible components use those roles.
    for (const entry of rendered) {
      const node = document.querySelector(entry.selector)
      if (!node || !node.getClientRects().length) {
        failures.push('Rendered element missing/hidden: ' + entry.selector)
        continue
      }
      if (!(entry.role in expected)) {
        failures.push('Unknown rendered role: ' + entry.role)
        continue
      }
      compare(entry.selector + ' ' + entry.property,
        getComputedStyle(node).getPropertyValue(entry.property).trim(),
        expected[entry.role])
    }
  } finally {
    probe.remove()
  }
  const roles = new Set(rendered.map((entry) => entry.role))
  const renderedCoverage = ['yu-bg-canvas', 'yu-bg-panel', 'text-primary', 'action-primary'].every((role) => roles.has(role))
  return { ok: failures.length === 0 && renderedCoverage, theme, version: contract.version,
    selector: actualTheme, renderedCoverage, results, failures: renderedCoverage ? failures : [...failures, 'Missing visible canvas/panel/text/action checks'] }
}
