const POLL_MS = 100
const GIVE_UP_MS = 30000

// AgentView exposes no way to send a message from outside, so this drives its
// input once the input is enabled; returns a cancel function.
export function sendThroughChatInput(text: string, onSent: () => void): () => void {
  const startedAt = Date.now()
  const id = setInterval(() => {
    const input = document.querySelector<HTMLInputElement>('.input-bar .chat-input')
    const send = document.querySelector<HTMLButtonElement>('.input-bar .send-button')
    if (Date.now() - startedAt > GIVE_UP_MS) {
      console.warn('Practice handoff message was not sent: the chat input stayed unavailable.')
      return clearInterval(id)
    }
    if (!input || !send || input.disabled) return

    if (input.value !== text) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    if (send.disabled) return
    clearInterval(id)
    send.click()
    onSent()
  }, POLL_MS)
  return () => clearInterval(id)
}
