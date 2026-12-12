import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Unseen-inspired subtle hairline ring cursor for desktop pointer devices.
 * Automatically fades back on buttons/inputs so interactions remain crisp.
 */
export default function CustomCursor() {
    const ringRef = useRef(null);
    const shouldReduceMotion = useReducedMotion();
    const [enabled, setEnabled] = useState(false);

    useEffect(() => {
        if (shouldReduceMotion || typeof window === "undefined") return undefined;
        const finePointer = window.matchMedia?.("(pointer: fine)")?.matches;
        if (!finePointer) return undefined;
        setEnabled(true);

        let targetX = -100;
        let targetY = -100;
        let currentX = -100;
        let currentY = -100;
        let hidden = true;
        let compact = false;
        let rafId = 0;

        const update = () => {
            currentX += (targetX - currentX) * 0.2;
            currentY += (targetY - currentY) * 0.2;
            const el = ringRef.current;
            if (el) {
                const scale = hidden ? 0 : compact ? 0.65 : 1;
                el.style.transform = `translate3d(${currentX - 14}px, ${currentY - 14}px, 0) scale(${scale})`;
                el.style.opacity = hidden ? "0" : compact ? "0.28" : "0.55";
            }
            rafId = window.requestAnimationFrame(update);
        };

        const onMove = (e) => {
            targetX = e.clientX;
            targetY = e.clientY;
            hidden = false;
            const target = e.target;
            if (target instanceof Element) {
                compact = Boolean(
                    target.closest("button, a, input, select, textarea, [role='button']"),
                );
            } else {
                compact = false;
            }
        };

        const onLeave = () => {
            hidden = true;
        };

        window.addEventListener("pointermove", onMove, { passive: true });
        document.addEventListener("mouseleave", onLeave);
        rafId = window.requestAnimationFrame(update);

        return () => {
            window.cancelAnimationFrame(rafId);
            window.removeEventListener("pointermove", onMove);
            document.removeEventListener("mouseleave", onLeave);
        };
    }, [shouldReduceMotion]);

    if (!enabled) return null;

    return (
        <div
            ref={ringRef}
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-[90] size-7 rounded-full border border-ink/70 mix-blend-difference transition-opacity duration-200"
            style={{ opacity: 0, willChange: "transform" }}
        />
    );
}
