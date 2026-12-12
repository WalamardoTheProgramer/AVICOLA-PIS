import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import colonnadeWaterBg from "../assets/images/scenes/colonnade_water_bg.jpg";

/**
 * Living Unseen-inspired architectural colonnade & interactive water pool engine.
 * - Mouse-reactive depth parallax on the sunlit plaster arches
 * - Perspective concentric water ripples + effervescent bubbling ("burbujeo") on move & click
 * - Gentle fluttering silhouettes drifting through the misty center
 */
export default function ArchitecturalBackdrop() {
    const bgImgRef = useRef(null);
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

        let targetPx = 0.5;
        let targetPy = 0.5;
        let smoothPx = 0.5;
        let smoothPy = 0.5;
        let lastMoveTime = 0;
        let lastRippleX = -999;
        let lastRippleY = -999;
        let t = 0;
        let rafId = 0;

        const ripples = [];
        const bubbles = [];

        // Graceful sunlit particles / distant white birds gliding through arches
        const flutterers = Array.from({ length: 18 }, (_, i) => ({
            x: Math.random() * width,
            y: height * (0.06 + Math.random() * 0.42),
            vx: (0.28 + Math.random() * 0.42) * (i % 2 === 0 ? 1 : -1),
            size: 2.8 + Math.random() * 3.4,
            phase: Math.random() * Math.PI * 2,
            flapSpeed: 3.5 + Math.random() * 2.5,
            alpha: 0.25 + Math.random() * 0.35,
        }));

        const resize = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const spawnRipple = (x, y, strength = 1, isClick = false) => {
            const inWaterZone = y > height * 0.46;
            const ringCount = isClick ? 3 : 1;
            for (let k = 0; k < ringCount; k++) {
                ripples.push({
                    x,
                    y,
                    radius: 4 + k * 7,
                    maxRadius: (isClick ? 125 : 68) * strength + k * 24,
                    speed: (isClick ? 2.6 : 1.75) - k * 0.28,
                    alpha: isClick ? 0.65 - k * 0.14 : inWaterZone ? 0.42 : 0.24,
                    aspect: inWaterZone ? 0.34 : 0.44,
                    lineWidth: isClick ? 1.8 - k * 0.35 : 1.2,
                });
            }

            // Spawn effervescent water bubbles ("burbujeo")
            const bubbleCount = isClick ? (inWaterZone ? 16 : 10) : inWaterZone ? 3 : 1;
            for (let b = 0; b < bubbleCount; b++) {
                bubbles.push({
                    x: x + (Math.random() - 0.5) * (isClick ? 44 : 18),
                    y: y + (Math.random() - 0.5) * (isClick ? 18 : 8),
                    vy: -(0.7 + Math.random() * (isClick ? 1.8 : 1.1)),
                    vx: (Math.random() - 0.5) * (isClick ? 0.9 : 0.4),
                    r: (isClick ? 2.2 : 1.5) + Math.random() * (isClick ? 4.8 : 2.8),
                    life: 1,
                    decay: 0.012 + Math.random() * 0.015,
                    wobble: Math.random() * Math.PI * 2,
                });
            }

            // Cap array sizes for consistent 60fps
            if (ripples.length > 48) ripples.splice(0, ripples.length - 48);
            if (bubbles.length > 110) bubbles.splice(0, bubbles.length - 110);
        };

        const onPointerMove = (e) => {
            if (width <= 0 || height <= 0) return;
            targetPx = e.clientX / width;
            targetPy = e.clientY / height;

            if (shouldReduceMotion) return;
            const now = performance.now();
            const dist = Math.hypot(e.clientX - lastRippleX, e.clientY - lastRippleY);
            if (now - lastMoveTime > 42 && dist > 18) {
                lastMoveTime = now;
                lastRippleX = e.clientX;
                lastRippleY = e.clientY;
                spawnRipple(e.clientX, e.clientY, 0.9, false);
            }
        };

        const onPointerDown = (e) => {
            if (shouldReduceMotion) return;
            spawnRipple(e.clientX, e.clientY, 1.15, true);
        };

        resize();
        window.addEventListener("resize", resize);
        window.addEventListener("pointermove", onPointerMove, { passive: true });
        window.addEventListener("pointerdown", onPointerDown, { passive: true });

        const drawFrame = () => {
            t += shouldReduceMotion ? 0 : 0.016;
            smoothPx += (targetPx - smoothPx) * 0.055;
            smoothPy += (targetPy - smoothPy) * 0.055;

            // Smooth 3D architectural parallax shift on the colonnade photo
            if (bgImgRef.current) {
                const shiftX = (0.5 - smoothPx) * 26;
                const shiftY = (0.5 - smoothPy) * 16;
                bgImgRef.current.style.transform = `translate3d(${shiftX}px, ${shiftY}px, 0) scale(1.06)`;
            }

            ctx.clearRect(0, 0, width, height);

            // Subtle sunlit caustics shimmer on lower water pool surface
            if (!shouldReduceMotion) {
                const waterTop = height * 0.64;
                for (let s = 0; s < 5; s++) {
                    const waveY = waterTop + ((s + 0.5) / 5) * (height - waterTop);
                    const waveX = width * 0.5 + Math.sin(t * 0.65 + s * 1.4) * (width * 0.14);
                    const grad = ctx.createRadialGradient(
                        waveX,
                        waveY,
                        4,
                        waveX,
                        waveY,
                        width * 0.22,
                    );
                    grad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
                    grad.addColorStop(0.5, "rgba(197, 216, 157, 0.08)");
                    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
                    ctx.save();
                    ctx.scale(1, 0.35);
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(waveX, waveY / 0.35, width * 0.22, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }

                // Fluttering silhouettes gliding calmly across upper mist
                for (const f of flutterers) {
                    f.x += f.vx;
                    if (f.x < -30) f.x = width + 30;
                    if (f.x > width + 30) f.x = -30;
                    const fy = f.y + Math.sin(t * 1.2 + f.phase) * 9;
                    const wingSpan = f.size;
                    const flapY = Math.sin(t * f.flapSpeed + f.phase) * (f.size * 0.65);

                    ctx.save();
                    ctx.strokeStyle = `rgba(33, 33, 33, ${f.alpha})`;
                    ctx.lineWidth = 1.2;
                    ctx.lineCap = "round";
                    ctx.beginPath();
                    ctx.moveTo(f.x - wingSpan, fy - flapY);
                    ctx.quadraticCurveTo(f.x - wingSpan * 0.4, fy - wingSpan * 0.35, f.x, fy);
                    ctx.quadraticCurveTo(f.x + wingSpan * 0.4, fy - wingSpan * 0.35, f.x + wingSpan, fy - flapY);
                    ctx.stroke();
                    ctx.restore();
                }
            }

            // Concentric perspective water ripples with subtle chromatic edge
            for (let i = ripples.length - 1; i >= 0; i--) {
                const rp = ripples[i];
                rp.radius += rp.speed;
                const progress = rp.radius / rp.maxRadius;
                const alpha = rp.alpha * Math.max(0, 1 - progress);

                if (progress >= 1 || alpha <= 0.01) {
                    ripples.splice(i, 1);
                    continue;
                }

                const rx = rp.radius;
                const ry = rp.radius * rp.aspect;

                // Subtle cyan chromatic outer refraction ring
                ctx.beginPath();
                ctx.ellipse(rp.x + 1.2, rp.y, rx, ry, 0, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(120, 196, 212, ${alpha * 0.55})`;
                ctx.lineWidth = rp.lineWidth;
                ctx.stroke();

                // Crisp bright sunlit water crest ring
                ctx.beginPath();
                ctx.ellipse(rp.x, rp.y, rx, ry, 0, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
                ctx.lineWidth = rp.lineWidth;
                ctx.stroke();

                // Delicate dark shadow trough just inside crest
                if (rx > 8) {
                    ctx.beginPath();
                    ctx.ellipse(rp.x, rp.y + 0.8, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(60, 74, 68, ${alpha * 0.25})`;
                    ctx.lineWidth = 0.8;
                    ctx.stroke();
                }
            }

            // Effervescent rising water bubbles ("burbujeo")
            for (let i = bubbles.length - 1; i >= 0; i--) {
                const b = bubbles[i];
                b.x += b.vx + Math.sin(t * 5 + b.wobble) * 0.32;
                b.y += b.vy;
                b.life -= b.decay;

                if (b.life <= 0) {
                    bubbles.splice(i, 1);
                    continue;
                }

                const a = Math.max(0, b.life);
                // Translucent bubble fill + rim
                ctx.beginPath();
                ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.26})`;
                ctx.fill();
                ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.78})`;
                ctx.lineWidth = 0.9;
                ctx.stroke();

                // Tiny specular glint dot on upper-left of bubble
                ctx.beginPath();
                ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.7, b.r * 0.25), 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.92})`;
                ctx.fill();
            }

            if (!shouldReduceMotion) {
                rafId = window.requestAnimationFrame(drawFrame);
            }
        };

        drawFrame();
        return () => {
            window.cancelAnimationFrame(rafId);
            window.removeEventListener("resize", resize);
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerdown", onPointerDown);
        };
    }, [shouldReduceMotion]);

    return (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#EFECE7]">
            {/* Sunlit Arched Colonnade & Water Pool Photography Layer */}
            <img
                ref={bgImgRef}
                src={colonnadeWaterBg}
                alt=""
                className="h-full w-full object-cover opacity-90 transition-transform duration-75 ease-out"
                style={{ transform: "scale(1.06)", willChange: "transform" }}
            />
            {/* Soft Bright Mist Diffusion so UI typography stays crisp while arches & water shine */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#F4F1EC]/44 via-[#F4F1EC]/22 to-[#EAE5DD]/16" />
            {/* Interactive Water Ripples, Bubbles & Gliding Birds Canvas */}
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
            {/* Subtle Unseen Film Grain */}
            <div className="unseen-grain absolute inset-0 opacity-[0.03] mix-blend-multiply" />
        </div>
    );
}
