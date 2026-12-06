export function worldSeed(value?: string | null): string {
  return (
    value?.trim() ||
    Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) =>
      n.toString(16).padStart(8, '0'),
    ).join('')
  )
}
