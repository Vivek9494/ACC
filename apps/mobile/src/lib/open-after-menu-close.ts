/**
 * Runs `fn` on the next paint after the current close.
 * Used after unmounting the ⋮ Portal menu before BottomSheet `present()`.
 * Does not use InteractionManager (Animated.loop can hold that queue forever).
 */
export function openAfterMenuClose(fn: () => void): { cancel: () => void } {
  let cancelled = false;
  let innerId: number | null = null;
  const outerId = requestAnimationFrame(() => {
    innerId = requestAnimationFrame(() => {
      innerId = null;
      if (!cancelled) {
        fn();
      }
    });
  });

  return {
    cancel: () => {
      cancelled = true;
      cancelAnimationFrame(outerId);
      if (innerId != null) {
        cancelAnimationFrame(innerId);
        innerId = null;
      }
    },
  };
}
