const chatDraftOffers = new Map<string, string>();

const chatDraftListeners = new Set<() => void>();

export function chatDraftOffer(instanceId: string, botId: string, text: string) {
  chatDraftOffers.set(`${instanceId}/${botId}`, text);

  for (const listener of chatDraftListeners) {
    listener();
  }
}

export function chatDraftTake(draftKey: string): string | null {
  for (const [key, text] of chatDraftOffers) {
    if (draftKey === key || draftKey.startsWith(`${key}/`)) {
      chatDraftOffers.delete(key);

      return text;
    }
  }

  return null;
}

export function chatDraftWatch(listener: () => void): () => void {
  chatDraftListeners.add(listener);

  return () => chatDraftListeners.delete(listener);
}
