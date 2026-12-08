export const errorMessage = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback
