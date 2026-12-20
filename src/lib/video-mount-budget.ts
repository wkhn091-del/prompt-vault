/** Cap how many <video> elements may have src mounted at once. */
const MAX = 4;
const mounted = new Set<string>();
const waiters = new Map<string, () => void>();

export function canMountVideo(id: string): boolean {
  if (mounted.has(id)) return true;
  return mounted.size < MAX;
}

export function claimVideoMount(id: string): boolean {
  if (mounted.has(id)) return true;
  if (mounted.size >= MAX) return false;
  mounted.add(id);
  return true;
}

export function releaseVideoMount(id: string): void {
  if (!mounted.has(id)) return;
  mounted.delete(id);
  const next = waiters.keys().next().value;
  if (next) {
    const wake = waiters.get(next);
    waiters.delete(next);
    wake?.();
  }
}

/** Wait until a mount slot is free (or already claimed). */
export function awaitVideoMount(
  id: string,
  signal?: AbortSignal,
): Promise<boolean> {
  if (claimVideoMount(id)) return Promise.resolve(true);
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(false);
      return;
    }
    const wake = () => {
      if (signal?.aborted) {
        waiters.delete(id);
        resolve(false);
        return;
      }
      if (claimVideoMount(id)) resolve(true);
      else waiters.set(id, wake);
    };
    waiters.set(id, wake);
    signal?.addEventListener(
      "abort",
      () => {
        waiters.delete(id);
        resolve(false);
      },
      { once: true },
    );
  });
}
