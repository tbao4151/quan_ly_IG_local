/** Simulated network latency for mock services (0 in unit tests). */
export const MOCK_LATENCY_MS = import.meta.env.MODE === 'test' ? 0 : 220

export function delay<T>(value: T, ms = MOCK_LATENCY_MS): Promise<T> {
  if (import.meta.env.MODE === 'test' || ms <= 0) return Promise.resolve(value)
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

export function clone<T>(value: T): T {
  return structuredClone(value)
}
