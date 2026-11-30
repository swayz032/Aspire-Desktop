/** Context is supplemental UI evidence, never a replacement for server-side source retrieval. */
export function withAgentScreenContext(text: string, context?: string): string {
  return context?.trim()
    ? `${text}\n\nCurrent screen context (verify against current source records; normal approval policy applies):\n${context}`
    : text;
}
