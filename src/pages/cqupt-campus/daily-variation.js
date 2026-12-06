export function worldSeed(value = '') {
  return (
    value?.trim() ||
    Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) =>
      n.toString(16).padStart(8, '0'),
    ).join('')
  )
}

// Key choices to the simulated date and actor, so rendering, pausing and
// opening a floor in a different order cannot change the day's programme.
export function dailySample(date, identity, purpose, seed) {
  const key =
    (seed == null ? '' : seed.length + ':' + seed + '|') +
    date +
    '|' +
    identity +
    '|' +
    purpose

  let hash = 2166136261

  for (let i = 0; i < key.length; i++)
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)

  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35)

  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}
