import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Full-viewport ambient architectural light & organic geometric canvas
 * inspired by Unseen Studio® surface atmosphere.
 */
export default function ArchitecturalBackdrop({ variant = "plaster" }) {
    const canvasRef = useRef(null);
    const shouldReduceMotion = useReducedMotion();

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext("2d");
        if (!ctx) return undefined;

        let width = window.innerWidth;
        let height = window.innerHeight;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);
        let pointerX = 0.5;
        let pointerY = 0.4;
        let smoothX = 0.5;
        let smoothY = 0.4;
        let t = 0;
        let rafId = 0;

        const resize = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const onPointerMove = (e) => {
            if (width <= 0 || height <= 0) return;
            pointerX = e.clientX / width;
            pointerY = e.clientY / height;
        };

        resize();
        window.addEventListener("resize", resize);
        window.addEventListener("pointermove", onPointerMove, { passive: true });

        const isDark = variant === "obsidian";

        const draw = () => {
            t += shouldReduceMotion ? 0 : 0.0055;
            smoothX += (pointerX - smoothX) * 0.045;
            smoothY += (pointerY - smoothY) * 0.045;

            ctx.clearRect(0, 0, width, height);

            const px = (smoothX - 0.5) * 48;
            const py = (smoothY - 0.5) * 36;

            // Soft sunlit caustic radial bloom 1 (olive/sage highlight)
            const g1x = width * 0.78 + px * 0.8 + Math.sin(t) * 28;
            const g1y = height * 0.18 + py * 0.8 + Math.cos(t * 0.8) * 22;
            const g1 = ctx.createRadialGradient(g1x, g1y, 10, g1x, g1y, Math.max(width, height) * 0.46);
            if (isDark) {
                g1.addColorStop(0, "rgba(197, 216, 157, 0.11)");
                g1.addColorStop(0.55, "rgba(137, 152, 109, 0.04)");
                g1.addColorStop(1, "rgba(0, 0, 0, 0)");
            } else {
                g1.addColorStop(0, "rgba(197, 216, 157, 0.34)");
                g1.addColorStop(0.5, "rgba(230, 221, 210, 0.28)");
                g1.addColorStop(1, "rgba(244, 239, 234, 0)");
            }
            ctx.fillStyle = g1;
            ctx.fillRect(0, 0, width, height);

            // Soft warm sand/travertine bloom 2
            const g2x = width * 0.22 - px * 0.6 + Math.cos(t * 0.7) * 24;
            const g2y = height * 0.76 - py * 0.6 + Math.sin(t * 0.6) * 20;
            const g2 = ctx.createRadialGradient(g2x, g2y, 10, g2x, g2y, Math.max(width, height) * 0.42);
            if (isDark) {
                g2.addColorStop(0, "rgba(245, 158, 11, 0.07)");
                g2.addColorStop(1, "rgba(0, 0, 0, 0)");
            } else {
                g2.addColorStop(0, "rgba(234, 217, 210, 0.55)");
                g2.addColorStop(0.55, "rgba(239, 232, 223, 0.25)");
                g2.addColorStop(1, "rgba(244, 239, 234, 0)");
            }
            ctx.fillStyle = g2;
            ctx.fillRect(0, 0, width, height);

            // Architectural parabolic & orbital hairline geometry
            ctx.save();
            ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(33, 33, 33, 0.055)";
            ctx.lineWidth = 1;

            const archCx = width * 0.52 + px * 0.35;
            const archCy = height * 0.5 + py * 0.35;
            const archR = Math.min(width, height) * 0.38;

            ctx.beginPath();
            ctx.arc(archCx, archCy, archR, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.ellipse(
                archCx,
                archCy,
                archR * 1.42,
                archR * 0.52,
                -0.18 + Math.sin(t * 0.4) * 0.04,
                0,
                Math.PI * 2,
            );
            ctx.stroke();
            ctx.restore();

            if (!shouldReduceMotion) {
                rafId = window.requestAnimationFrame(draw);
            }
        };

        draw();
        return () => {
            window.cancelAnimationFrame(rafId);
            window.removeEventListener("resize", resize);
            window.removeEventListener("pointermove", onPointerMove);
        };
    }, [shouldReduceMotion, variant]);

    return (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            <canvas ref={canvasRef} className="h-full w-full" />
            <div className="unseen-grain absolute inset-0 opacity-[0.028] mix-blend-multiply" />
        </div>
    );
}
