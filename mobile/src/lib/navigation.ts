import type { Href, useRouter } from 'expo-router';

export function safeBack(
  router: Pick<ReturnType<typeof useRouter>, 'canGoBack' | 'back' | 'replace'>,
  fallback: Href,
): void {
  if (typeof router.canGoBack === 'function' && router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
