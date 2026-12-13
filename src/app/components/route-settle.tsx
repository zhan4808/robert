"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { finishTransition } from "../../lib/view-transition";

/**
 * Lets a fade between pages play once the new page has rendered. It sits in the root layout, outside the pages, so
 * it sees every route change; the project slides finish from their own page instead.
 */
export default function RouteSettle() {
    const pathname = usePathname();
    useEffect(() => {
        if (document.documentElement.dataset.transition === "fade") finishTransition();
    }, [pathname]);
    return null;
}
