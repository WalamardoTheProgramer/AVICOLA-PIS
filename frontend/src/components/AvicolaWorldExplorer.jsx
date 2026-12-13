import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Interactive draggable 3D RGB-chromatic wireframe globe inspired by unseen.co/world,
 * plotting live farm lots & telemetry nodes around the rotating sphere.
 */
export default function AvicolaWorldExplorer({
    fincaNombre = "Gestión Avícola",
    activeLots = [],
    onNavigateRoute,
    compact = false,
}) {
    const canvasRef = useRef(null);
    const shouldReduceMotion = useReducedMotion();
    const dragRef = useRef({
        dragging: false,
        lastX: 0,
        lastY: 0,
        rotY: 0.4,
        rotX: 0.22,
        velY: 0.0038,
        velX: 0,
    });
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext("2d");
        if (!ctx) return undefined;

        let width = canvas.clientWidth || 640;
        let height = canvas.clientHeight || 420;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);
        let rafId = 0;
        let t = 0;

        const resize = () => {
            width = canvas.clientWidth || 640;
            height = canvas.clientHeight || 420;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        window.addEventListener("resize", resize);

        const latSteps = 12;
        const lonSteps = 18;
        const nodes = [
            { label: "GALPÓN 01", lat: 0.35, lon: 0.2, color: "#C5D89D" },
            { label: "CURVA PESO", lat: -0.28, lon: 1.55, color: "#F59E0B" },
            { label: "JARVIS AI", lat: 0.15, lon: 2.85, color: "#00D4FF" },
            { label: "SANIDAD", lat: -0.42, lon: 4.1, color: "#C5D89D" },
            ...activeLots.slice(0, 4).map((l, idx) => ({
                label: `LOTE #${l.lote_id}`,
                lat: (idx % 2 === 0 ? 1 : -1) * (0.2 + idx * 0.12),
                lon: idx * 1.45 + 0.8,
                color: "#F6F0D7",
            })),
        ];

        function project(lat, lon, r, rx, ry, cx, cy, glitchOffset = 0) {
            const x0 = r * Math.cos(lat) * Math.cos(lon);
            const y0 = r * Math.sin(lat);
            const z0 = r * Math.cos(lat) * Math.sin(lon);

            // Rotate Y
            const x1 = x0 * Math.cos(ry) - z0 * Math.sin(ry);
            const z1 = x0 * Math.sin(ry) + z0 * Math.cos(ry);
            // Rotate X
            const y2 = y0 * Math.cos(rx) - z1 * Math.sin(rx);
            const z2 = y0 * Math.sin(rx) + z1 * Math.cos(rx);

            const perspective = 1 / (1 - z2 / (r * 3.4));
            const wave = Math.sin(y2 * 0.045 + t * 2.2) * glitchOffset;
            return {
                x: cx + (x1 + wave) * perspective,
                y: cy - y2 * perspective,
                z: z2,
            };
        }

        const draw = () => {
            t += shouldReduceMotion ? 0 : 0.016;
            const d = dragRef.current;
            if (!d.dragging && !shouldReduceMotion) {
                d.rotY += d.velY;
                d.rotX += d.velX;
                d.velY += (0.0035 - d.velY) * 0.03;
                d.velX *= 0.94;
            }

            ctx.clearRect(0, 0, width, height);
            const cx = width / 2;
            const cy = height / 2;
            const R = Math.min(width, height) * (compact ? 0.36 : 0.38);

            // Ambient green-earth halo behind sphere
            const bgGrad = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.45);
            bgGrad.addColorStop(0, "rgba(200, 220, 160, 0.14)");
            bgGrad.addColorStop(0.55, "rgba(182, 103, 58, 0.08)");
            bgGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
            ctx.fillStyle = bgGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, R * 1.45, 0, Math.PI * 2);
            ctx.fill();

            // Render botanical-earth chromatic split wireframe passes
            const passes = shouldReduceMotion
                ? [{ dx: 0, dy: 0, col: "rgba(246,242,233,0.22)", g: 0 }]
                : [
                      { dx: -1.4, dy: 0, col: "rgba(198, 125, 74, 0.24)", g: 2.2 },
                      { dx: 1.4, dy: 0, col: "rgba(142, 184, 102, 0.24)", g: 2.2 },
                      { dx: 0, dy: 0, col: "rgba(246, 242, 233, 0.26)", g: 1.4 },
                  ];

            for (const pass of passes) {
                ctx.strokeStyle = pass.col;
                ctx.lineWidth = 0.85;

                // Parallels
                for (let i = 1; i < latSteps; i++) {
                    const lat = -Math.PI / 2 + (Math.PI * i) / latSteps;
                    ctx.beginPath();
                    for (let s = 0; s <= 48; s++) {
                        const lon = (Math.PI * 2 * s) / 48;
                        const p = project(lat, lon, R, d.rotX, d.rotY, cx + pass.dx, cy + pass.dy, pass.g);
                        if (s === 0) ctx.moveTo(p.x, p.y);
                        else ctx.lineTo(p.x, p.y);
                    }
                    ctx.stroke();
                }

                // Meridians
                for (let j = 0; j < lonSteps; j++) {
                    const lon = (Math.PI * 2 * j) / lonSteps;
                    ctx.beginPath();
                    for (let s = 0; s <= 32; s++) {
                        const lat = -Math.PI / 2 + (Math.PI * s) / 32;
                        const p = project(lat, lon, R, d.rotX, d.rotY, cx + pass.dx, cy + pass.dy, pass.g);
                        if (s === 0) ctx.moveTo(p.x, p.y);
                        else ctx.lineTo(p.x, p.y);
                    }
                    ctx.stroke();
                }
            }

            // Live interactive farm nodes floating on front hemisphere
            for (const node of nodes) {
                const p = project(node.lat, node.lon, R * 1.03, d.rotX, d.rotY, cx, cy, 0);
                const alpha = p.z >= 0 ? 0.95 : 0.22;
                ctx.fillStyle = node.color;
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.z >= 0 ? 3.5 : 2, 0, Math.PI * 2);
                ctx.fill();

                if (p.z > 0.15) {
                    ctx.font = '600 10px "Plus Jakarta Sans", Satoshi, system-ui, sans-serif';
                    ctx.fillStyle = "rgba(255,255,255,0.86)";
                    ctx.fillText(node.label, p.x + 8, p.y + 3);
                }
                ctx.globalAlpha = 1;
            }

            if (!shouldReduceMotion) {
                rafId = window.requestAnimationFrame(draw);
            }
        };

        draw();
        return () => {
            window.cancelAnimationFrame(rafId);
            window.removeEventListener("resize", resize);
        };
    }, [activeLots, compact, shouldReduceMotion]);

    function handlePointerDown(e) {
        dragRef.current.dragging = true;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        setIsDragging(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    function handlePointerMove(e) {
        const d = dragRef.current;
        if (!d.dragging) return;
        const dx = e.clientX - d.lastX;
        const dy = e.clientY - d.lastY;
        d.lastX = e.clientX;
        d.lastY = e.clientY;
        d.velY = dx * 0.008;
        d.velX = dy * 0.006;
        d.rotY += d.velY;
        d.rotX = Math.max(-1.1, Math.min(1.1, d.rotX + d.velX));
    }

    function handlePointerUp() {
        dragRef.current.dragging = false;
        setIsDragging(false);
    }

    return (
        <section
            aria-label="Explorador 3D del ecosistema avícola"
            className="relative isolate overflow-hidden rounded-[2rem] border border-light-green/15 bg-[#16261B] text-white shadow-[0_28px_72px_-24px_rgba(22,38,27,0.72)]"
        >
            <div className="unseen-grain pointer-events-none absolute inset-0 opacity-[0.06]" />

            <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`relative flex flex-col items-center justify-center touch-none select-none ${
                    compact ? "min-h-[22rem]" : "min-h-[26rem] sm:min-h-[30rem]"
                } ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
            >
                <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

                {/* Mixed Sans + Italic Serif Unseen-World Lockup */}
                <div className="pointer-events-none relative z-10 px-6 text-center">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.26em] text-light-green/80">
                        {fincaNombre} · Telemetría en órbita
                    </p>
                    <h2 className="flex flex-wrap items-baseline justify-center tracking-tight">
                        <span className="text-4xl font-bold uppercase tracking-[-0.03em] text-white sm:text-6xl">
                            AVÍCOLA
                        </span>
                        <span className="font-editorial text-5xl uppercase font-normal tracking-tight text-white/95 sm:text-7xl">
                            WORLD
                        </span>
                    </h2>
                    <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/45 px-4 py-1.5 text-[11px] font-medium text-white/75 backdrop-blur-md">
                        <svg viewBox="0 0 24 24" fill="none" className="size-3.5 text-light-green">
                            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
                            <ellipse cx="12" cy="12" rx="4.2" ry="9" stroke="currentColor" strokeWidth="1.3" />
                            <path d="M3 12h18" stroke="currentColor" strokeWidth="1.3" />
                        </svg>
                        <span>Arrastra para explorar la finca</span>
                    </div>
                </div>

                {/* Bottom Quick Actions */}
                {onNavigateRoute && (
                    <div className="relative z-10 mt-6 flex flex-wrap justify-center gap-2 px-4 pb-5">
                        {[
                            { to: "/indicadores", label: "Indicadores ↘" },
                            { to: "/desviaciones", label: "Desviaciones ↘" },
                            { to: "/asistente", label: "Abrir JARVIS ↘" },
                        ].map((item) => (
                            <motion.button
                                key={item.to}
                                type="button"
                                whileHover={{ y: -2 }}
                                whileTap={{ scale: 0.96 }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onNavigateRoute(item.to);
                                }}
                                className="rounded-full border border-white/20 bg-white/8 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition hover:border-white hover:bg-white hover:text-ink"
                            >
                                {item.label}
                            </motion.button>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
