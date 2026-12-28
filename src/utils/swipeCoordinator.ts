/**
 * Shared singleton coordinator across swipeable PDF rows and custom chapter headers
 * so opening one swiped item automatically closes any other open item.
 */
type SwipeCloseListener = (openedKey: string | null) => void;

const swipeListeners = new Set<SwipeCloseListener>();

export function subscribeSwipeClose(listener: SwipeCloseListener): () => void {
  swipeListeners.add(listener);
  return () => {
    swipeListeners.delete(listener);
  };
}

export function notifySwipeOpened(openedKey: string | null): void {
  swipeListeners.forEach((fn) => fn(openedKey));
}
