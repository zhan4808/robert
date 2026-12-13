let finish: (() => void) | null = null;

/**
 * How a navigation plays: `forward` and `back` slide between the strip and a project, and `fade` cross-fades the
 * whole page (the nav tabs).
 */
export type TransitionKind = "forward" | "back" | "fade";

/**
 * Navigates inside a view transition. `kind` is set on <html> as `data-transition` while it plays, so the CSS can
 * slide forward into a page, back out of it, or fade between two.
 */
export function pushWithTransition(
    router: { push: (href: string) => void },
    href: string,
    kind: TransitionKind = "forward"
) {
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        router.push(href);
        return;
    }
    const root = document.documentElement;
    root.dataset.transition = kind;
    const transition = document.startViewTransition(
        () =>
            new Promise<void>((resolve) => {
                finish = resolve;
                router.push(href);
                // The old page stays frozen until this resolves, so don't wait forever on a slow load.
                setTimeout(resolve, 1500);
            })
    );
    transition.finished.finally(() => delete root.dataset.transition);
}

/** True while a page is rendering as the destination of `pushWithTransition`. */
export const isTransitioning = () => finish !== null;

/** Called by the destination page once it has rendered, which lets the transition play. */
export function finishTransition() {
    finish?.();
    finish = null;
}
