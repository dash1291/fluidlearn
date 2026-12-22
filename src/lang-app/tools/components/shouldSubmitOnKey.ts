export function shouldSubmitOnKey(e: { key: string; keyCode?: number; nativeEvent: { isComposing?: boolean } }): boolean {
  return e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229
}
