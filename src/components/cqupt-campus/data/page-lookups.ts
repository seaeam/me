// Records are keyed by published names. A selected map feature may have no entry.
export function lookup<T>(
  records: Readonly<Partial<Record<string, T>>>,
  key?: string,
): T | undefined {
  return key ? records[key] : undefined
}
