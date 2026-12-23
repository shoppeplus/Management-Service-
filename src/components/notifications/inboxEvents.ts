export const inboxUpdated = 'ommi:inbox-updated'

export function notifyInboxUpdated() {
  window.dispatchEvent(new Event(inboxUpdated))
}
