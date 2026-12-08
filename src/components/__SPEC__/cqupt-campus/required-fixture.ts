export function requiredFixture<T>(value: T | null | undefined): T {
  if (value == null)
    throw new Error('Expected the test fixture to contain this value')

  return value
}
