import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import chickBody from "../assets/images/rig/chick_body.png";
import chickWingLeft from "../assets/images/rig/chick_wing_left.png";
import chickWingRight from "../assets/images/rig/chick_wing_right.png";
import chickFootLeft from "../assets/images/rig/chick_foot_left.png";
import chickFootRight from "../assets/images/rig/chick_foot_right.png";
import chickEyesBlink from "../assets/images/rig/chick_eyes_blink.png";
import chickBeakOpen from "../assets/images/rig/chick_beak_open.png";

export const JARVIS_THEMES = {
    gold: {
        label: "Dorado Stark",
        primary: "#f59e0b",
        rgb: [245, 158, 11],
        glow: "rgba(245, 158, 11, 0.55)",
        ring: "rgba(253, 230, 138, 0.85)",
        bg: "rgba(35, 22, 5, 0.92)",
        badgeText: "#fef3c7",
    },
    cyan: {
        label: "Cian Arc",
        primary: "#00d4ff",
        rgb: [0, 212, 255],
        glow: "rgba(0, 212, 255, 0.55)",
        ring: "rgba(122, 238, 255, 0.85)",
        bg: "rgba(6, 20, 34, 0.92)",
        badgeText: "#cffafe",
    },
    red: {
        label: "Carmesí Iron Man",
        primary: "#ff2e43",
        rgb: [255, 46, 67],
        glow: "rgba(255, 46, 67, 0.55)",
        ring: "rgba(255, 179, 186, 0.85)",
        bg: "rgba(28, 6, 10, 0.92)",
        badgeText: "#ffe4e6",
    },
    green: {
        label: "Esmeralda",
        primary: "#00ff88",
        rgb: [0, 255, 136],
        glow: "rgba(0, 255, 136, 0.50)",
        ring: "rgba(122, 255, 204, 0.85)",
        bg: "rgba(5, 22, 14, 0.92)",
        badgeText: "#d1fae5",
    },
    purple: {
        label: "Cuántico Púrpura",
        primary: "#a855f7",
        rgb: [168, 85, 247],
        glow: "rgba(168, 85, 247, 0.55)",
        ring: "rgba(216, 180, 254, 0.85)",
        bg: "rgba(18, 6, 32, 0.92)",
        badgeText: "#f3e8ff",
    },
    white: {
        label: "Holograma Blanco",
        primary: "#e2e8f0",
        rgb: [226, 232, 240],
        glow: "rgba(226, 232, 240, 0.50)",
        ring: "rgba(248, 250, 252, 0.90)",
        bg: "rgba(15, 23, 42, 0.92)",
        badgeText: "#f8fafc",
    },
    olive: {
        label: "Avícola Natura",
        primary: "#9CAB84",
        rgb: [156, 171, 132],
        glow: "rgba(156, 171, 132, 0.55)",
        ring: "rgba(197, 216, 157, 0.90)",
        bg: "rgba(18, 25, 16, 0.92)",
        badgeText: "#F6F0D7",
    },
};

const STATE_LABELS = {
    idle: "JARVIS // en línea",
    listening: "Escuchando…",
    thinking: "Procesando…",
    speaking: "Hablando…",
    muted: "Silenciado",
};

const SIZE_MAP = {
    xs: { box: 52, chick: 38 },
    sm: { box: 68, chick: 50 },
    md: { box: 98, chick: 72 },
    lg: { box: 148, chick: 108 },
    xl: { box: 210, chick: 150 },
};

export default function JarvisChickenAvatar({
    state = "idle",
    audioLevel = 0,
    theme = "gold",
    size = "md",
    showStatus = false,
    interactive = true,
    onClick,
    className = "",
    badgeText,
}) {
    const shouldReduceMotion = useReducedMotion();
    const canvasRef = useRef(null);
    const [hovered, setHovered] = useState(false);
    const [flappingBurst, setFlappingBurst] = useState(false);
    const [blinking, setBlinking] = useState(false);
    const [beakOpen, setBeakOpen] = useState(false);
    const stateRef = useRef(state);
    const levelRef = useRef(audioLevel);
    const themeRef = useRef(theme);

    stateRef.current = state;
    levelRef.current = audioLevel;
    themeRef.current = theme;

    const palette = JARVIS_THEMES[theme] ?? JARVIS_THEMES.gold;
    const dims = SIZE_MAP[size] ?? SIZE_MAP.md;

    // Natural periodic pixel-art eye blinking
    useEffect(() => {
        if (shouldReduceMotion) return undefined;
        let blinkTimer = 0;
        let closeTimer = 0;

        const scheduleBlink = () => {
            const delay = 2600 + Math.random() * 2800;
            blinkTimer = window.setTimeout(() => {
                setBlinking(true);
                closeTimer = window.setTimeout(() => {
                    setBlinking(false);
                    scheduleBlink();
                }, 150);
            }, delay);
        };
        scheduleBlink();
        return () => {
            window.clearTimeout(blinkTimer);
            window.clearTimeout(closeTimer);
        };
    }, [shouldReduceMotion]);

    // Crisp pixel-art chirping beak cadence while speaking
    useEffect(() => {
        if (shouldReduceMotion || state !== "speaking") {
            setBeakOpen(false);
            return undefined;
        }
        setBeakOpen(true);
        const timer = window.setInterval(() => {
            setBeakOpen((prev) => !prev);
        }, 145);
        return () => window.clearInterval(timer);
    }, [state, shouldReduceMotion]);

    // Reactive holographic particle & ring aura canvas
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext("2d");
        if (!ctx) return undefined;

        const dpr = window.devicePixelRatio || 1;
        const total = dims.box;
        canvas.width = total * dpr;
        canvas.height = total * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const particleCount = size === "xs" ? 16 : size === "sm" ? 22 : 34;
        const particles = Array.from({ length: particleCount }, (_, i) => ({
            angle: (Math.PI * 2 * i) / particleCount,
            orbit: 0.34 + (i % 4) * 0.04,
            speed: (0.45 + (i % 5) * 0.2) * (i % 2 === 0 ? 1 : -1),
            radius: size === "xs" ? 1.1 : 1.5 + (i % 3) * 0.55,
            phase: i * 0.7,
        }));

        let animId = 0;
        let t = 0;
        let smoothLevel = 0;

        function drawFrame() {
            const st = stateRef.current;
            const targetLevel = Math.max(0, Math.min(1, levelRef.current || 0));
            smoothLevel += (targetLevel - smoothLevel) * 0.24;
            const pal = JARVIS_THEMES[themeRef.current] ?? JARVIS_THEMES.gold;
            const [r, g, b] = pal.rgb;

            const speedMul =
                st === "thinking"
                    ? 2.8
                    : st === "speaking"
                      ? 1.8 + smoothLevel * 2.4
                      : st === "listening"
                        ? 1.5
                        : st === "muted"
                          ? 0.25
                          : 0.7;

            t += 0.016 * speedMul;

            ctx.clearRect(0, 0, total, total);
            const cx = total / 2;
            const cy = total / 2;
            const baseR = total * 0.42;

            const glowAlpha =
                st === "muted"
                    ? 0.14
                    : st === "speaking"
                      ? 0.34 + smoothLevel * 0.32
                      : st === "listening"
                        ? 0.3 + Math.sin(t * 4) * 0.08
                        : st === "thinking"
                          ? 0.35
                          : 0.22;

            const rad = ctx.createRadialGradient(
                cx,
                cy,
                baseR * 0.15,
                cx,
                cy,
                baseR * (1.1 + smoothLevel * 0.2),
            );
            rad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${glowAlpha})`);
            rad.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, ${glowAlpha * 0.35})`);
            rad.addColorStop(1, "rgba(0, 0, 0, 0)");
            ctx.fillStyle = rad;
            ctx.beginPath();
            ctx.arc(cx, cy, baseR * 1.25, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(t * 0.7);
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${st === "muted" ? 0.22 : 0.65})`;
            ctx.lineWidth = size === "xs" ? 1.2 : 1.8;
            const ringR =
                baseR *
                (0.92 +
                    (st === "speaking"
                        ? smoothLevel * 0.14
                        : st === "listening"
                          ? Math.sin(t * 3.5) * 0.05
                          : 0));
            ctx.setLineDash([ringR * 0.55, ringR * 0.28, ringR * 0.2, ringR * 0.22]);
            ctx.beginPath();
            ctx.arc(0, 0, ringR, 0, Math.PI * 2);
            ctx.stroke();

            if (st === "thinking" || st === "speaking" || st === "listening") {
                ctx.rotate(-t * 1.45);
                ctx.strokeStyle = `rgba(255, 255, 255, ${st === "speaking" ? 0.55 + smoothLevel * 0.35 : 0.45})`;
                ctx.lineWidth = 1.2;
                ctx.setLineDash([ringR * 0.25, ringR * 0.45]);
                ctx.beginPath();
                ctx.arc(0, 0, ringR * 0.82, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();

            if ((st === "listening" || st === "speaking") && !shouldReduceMotion) {
                const waveProgress = (t * 0.9) % 1;
                const waveR = baseR * (0.72 + waveProgress * (0.4 + smoothLevel * 0.25));
                const waveAlpha = (1 - waveProgress) * (st === "speaking" ? 0.55 : 0.4);
                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${waveAlpha})`;
                ctx.lineWidth = 1.5;
                ctx.setLineDash([]);
                ctx.beginPath();
                ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
                ctx.stroke();
            }

            if (!shouldReduceMotion) {
                for (const p of particles) {
                    const a = p.angle + t * p.speed;
                    const wobble = Math.sin(t * 2.2 + p.phase) * 0.035;
                    const dist =
                        total *
                        (p.orbit + wobble + (st === "speaking" ? smoothLevel * 0.08 : 0));
                    const px = cx + Math.cos(a) * dist;
                    const py = cy + Math.sin(a) * dist;
                    const alpha =
                        st === "muted"
                            ? 0.2
                            : 0.45 + 0.45 * Math.sin(t * 3 + p.phase);
                    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
                    ctx.beginPath();
                    ctx.arc(px, py, p.radius, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            animId = window.requestAnimationFrame(drawFrame);
        }

        animId = window.requestAnimationFrame(drawFrame);
        return () => window.cancelAnimationFrame(animId);
    }, [dims.box, size, shouldReduceMotion]);

    // Cute, soft articulated body, wing, and foot animations
    const speakIntensity = Math.max(0.25, Math.min(1, audioLevel || 0.35));
    const speakWingDeg = 12 + speakIntensity * 16;

    let bodyAnimate = { y: 0, rotate: 0, scaleX: 1, scaleY: 1 };
    let bodyTransition = { duration: 0.3 };

    let leftWingAnimate = { rotate: 0, y: 0 };
    let rightWingAnimate = { rotate: 0, y: 0 };
    let wingTransition = { duration: 0.4 };

    let leftFootAnimate = { y: 0, rotate: 0 };
    let rightFootAnimate = { y: 0, rotate: 0 };
    let footTransition = { duration: 0.4 };

    if (!shouldReduceMotion) {
        if (flappingBurst) {
            // Cheerful cute double wing-flap & tiny hop on click
            bodyAnimate = {
                y: [0, -7, 0, -4, 0],
                rotate: [0, -2.5, 2.5, -1.5, 0],
                scaleX: [1, 1.03, 0.98, 1.02, 1],
                scaleY: [1, 0.98, 1.03, 0.99, 1],
            };
            bodyTransition = { duration: 0.62, ease: "easeInOut" };
            leftWingAnimate = { rotate: [0, 28, 8, 26, 0], y: [0, -2, 0, -1, 0] };
            rightWingAnimate = { rotate: [0, -28, -8, -26, 0], y: [0, -2, 0, -1, 0] };
            wingTransition = { duration: 0.62, ease: "easeInOut" };
            leftFootAnimate = { y: [0, -3, 0, -2, 0], rotate: [0, -5, 0, -3, 0] };
            rightFootAnimate = { y: [0, -2, 0, -3, 0], rotate: [0, 3, 0, 5, 0] };
            footTransition = { duration: 0.62, ease: "easeInOut" };
        } else if (state === "speaking") {
            // Happy chirping bounce & cozy wing flutter synced to voice volume
            const lift = -Math.min(5, speakIntensity * 6);
            bodyAnimate = {
                y: [0, lift, -1, lift * 0.65, 0],
                rotate: [-1.5, 1.8, -1, 1.5, -1.5],
                scaleX: [1, 1.02, 0.99, 1.01, 1],
                scaleY: [1, 0.98, 1.02, 0.99, 1],
            };
            bodyTransition = { duration: 0.48, repeat: Infinity, ease: "easeInOut" };

            leftWingAnimate = {
                rotate: [6, speakWingDeg, 10, speakWingDeg * 0.85, 6],
                y: [0, -1.5, 0, -1, 0],
            };
            rightWingAnimate = {
                rotate: [-6, -speakWingDeg, -10, -speakWingDeg * 0.85, -6],
                y: [0, -1.5, 0, -1, 0],
            };
            wingTransition = { duration: 0.44, repeat: Infinity, ease: "easeInOut" };

            leftFootAnimate = { y: [0, -1.8, 0], rotate: [0, -3.5, 0] };
            rightFootAnimate = { y: [-1.8, 0, -1.8], rotate: [3.5, 0, 3.5] };
            footTransition = { duration: 0.48, repeat: Infinity, ease: "easeInOut" };
        } else if (state === "thinking") {
            // Curious little head tilt & gentle alternating wing wiggle
            bodyAnimate = {
                y: [0, -4, 0, -3, 0],
                rotate: [-3.5, 3.5, -3.5],
                scaleX: [1, 1.02, 1],
                scaleY: [1, 0.98, 1],
            };
            bodyTransition = { duration: 1.0, repeat: Infinity, ease: "easeInOut" };

            leftWingAnimate = { rotate: [6, 20, 6] };
            rightWingAnimate = { rotate: [-20, -6, -20] };
            wingTransition = { duration: 0.85, repeat: Infinity, ease: "easeInOut" };

            leftFootAnimate = { y: [0, -2, 0], rotate: [0, -4, 0] };
            rightFootAnimate = { y: [-2, 0, -2], rotate: [4, 0, 4] };
            footTransition = { duration: 0.75, repeat: Infinity, ease: "easeInOut" };
        } else if (state === "listening") {
            // Attentive lean-in with wings slightly perked
            bodyAnimate = {
                y: [0, -3, 0],
                rotate: [-2.5, -0.5, -2.5],
                scaleX: 1.01,
                scaleY: 1.01,
            };
            bodyTransition = { duration: 1.4, repeat: Infinity, ease: "easeInOut" };
            leftWingAnimate = { rotate: [10, 16, 10] };
            rightWingAnimate = { rotate: [-10, -16, -10] };
            wingTransition = { duration: 1.4, repeat: Infinity, ease: "easeInOut" };
        } else if (hovered) {
            // Friendly cute wave on hover
            bodyAnimate = { y: [0, -3.5, 0], rotate: [0, -2, 2, 0] };
            bodyTransition = { duration: 0.75, repeat: Infinity, ease: "easeInOut" };
            leftWingAnimate = { rotate: [6, 22, 6] };
            rightWingAnimate = { rotate: [-6, -22, -6] };
            wingTransition = { duration: 0.75, repeat: Infinity, ease: "easeInOut" };
        } else if (state === "muted") {
            bodyAnimate = { y: [0, 1.5, 0], rotate: -3, scaleX: 0.97, scaleY: 0.96 };
            bodyTransition = { duration: 3.4, repeat: Infinity, ease: "easeInOut" };
            leftWingAnimate = { rotate: -2 };
            rightWingAnimate = { rotate: 2 };
            wingTransition = { duration: 0.5 };
        } else {
            // Cozy resting pose faithful to mascota.png + subtle breathing & gentle wing flutter
            bodyAnimate = {
                y: [0, -2.5, 0, -1.5, 0],
                rotate: [0, 1.2, 0, -1.2, 0],
                scaleX: [1, 1.015, 1, 1.008, 1],
                scaleY: [1, 0.985, 1, 0.992, 1],
            };
            bodyTransition = { duration: 3.6, repeat: Infinity, ease: "easeInOut" };

            leftWingAnimate = { rotate: [0, 0, 11, 2, 13, 0, 0] };
            rightWingAnimate = { rotate: [0, 0, -11, -2, -13, 0, 0] };
            wingTransition = { duration: 4.2, repeat: Infinity, ease: "easeInOut" };
        }
    }

    const handleChickClick = (event) => {
        setFlappingBurst(true);
        window.setTimeout(() => setFlappingBurst(false), 680);
        onClick?.(event);
    };

    const statusLabel = badgeText || STATE_LABELS[state] || STATE_LABELS.idle;
    const pixelStyle = { imageRendering: "pixelated" };

    return (
        <div className={`inline-flex flex-col items-center select-none ${className}`}>
            <motion.div
                role={interactive ? "button" : undefined}
                tabIndex={interactive ? 0 : undefined}
                onClick={interactive ? handleChickClick : undefined}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                onKeyDown={
                    interactive
                        ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  handleChickClick(e);
                              }
                          }
                        : undefined
                }
                whileHover={interactive ? { scale: 1.06 } : undefined}
                whileTap={interactive ? { scale: 0.93 } : undefined}
                style={{
                    width: dims.box,
                    height: dims.box,
                    boxShadow: `0 0 ${size === "xl" ? 28 : 16}px ${palette.glow}`,
                    background: palette.bg,
                    borderColor: palette.primary,
                }}
                className={`relative grid place-items-center overflow-hidden rounded-full border-2 transition-colors duration-300 ${
                    interactive
                        ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                        : ""
                }`}
            >
                <canvas
                    ref={canvasRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                />

                {/* Articulated Pixel-Art Chicken Rig */}
                <div
                    className="relative z-10"
                    style={{
                        width: dims.chick,
                        height: dims.chick * (1280 / 1080),
                    }}
                >
                    {/* Feet Layer */}
                    <motion.img
                        src={chickFootLeft}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        animate={leftFootAnimate}
                        transition={footTransition}
                        style={{
                            ...pixelStyle,
                            transformOrigin: "31% 90%",
                        }}
                        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                    />
                    <motion.img
                        src={chickFootRight}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        animate={rightFootAnimate}
                        transition={footTransition}
                        style={{
                            ...pixelStyle,
                            transformOrigin: "69% 90%",
                        }}
                        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                    />

                    {/* Upper Body Rig (Wings + Torso + Head + Blinking + Talking Beak move together) */}
                    <motion.div
                        animate={bodyAnimate}
                        transition={bodyTransition}
                        style={{
                            transformOrigin: "50% 78%",
                            filter:
                                state === "muted"
                                    ? "grayscale(0.55) brightness(0.82)"
                                    : `drop-shadow(0 0 8px ${palette.glow})`,
                        }}
                        className="relative h-full w-full"
                    >
                        {/* Left Wing (rotates gently outward clockwise from shoulder 22% 56%) */}
                        <motion.img
                            src={chickWingLeft}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            animate={leftWingAnimate}
                            transition={wingTransition}
                            style={{
                                ...pixelStyle,
                                transformOrigin: "22% 56%",
                            }}
                            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                        />

                        {/* Right Wing (rotates gently outward counter-clockwise from shoulder 78% 56%) */}
                        <motion.img
                            src={chickWingRight}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            animate={rightWingAnimate}
                            transition={wingTransition}
                            style={{
                                ...pixelStyle,
                                transformOrigin: "78% 56%",
                            }}
                            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                        />

                        {/* Main Chicken Body + Glasses */}
                        <img
                            src={chickBody}
                            alt="Pollo JARVIS"
                            draggable={false}
                            style={pixelStyle}
                            className="pointer-events-none relative h-full w-full object-contain"
                        />

                        {/* Authentic Pixel-Art Happy Blink Overlay (^ ^) */}
                        {blinking && state !== "muted" && (
                            <img
                                src={chickEyesBlink}
                                alt=""
                                aria-hidden="true"
                                draggable={false}
                                style={pixelStyle}
                                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                            />
                        )}

                        {/* Authentic Pixel-Art Chirping Beak Overlay when Speaking */}
                        {state === "speaking" && beakOpen && !shouldReduceMotion && (
                            <img
                                src={chickBeakOpen}
                                alt=""
                                aria-hidden="true"
                                draggable={false}
                                style={pixelStyle}
                                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                            />
                        )}

                        {/* Sleepy pixel badge when muted */}
                        {state === "muted" && !shouldReduceMotion && (
                            <motion.span
                                aria-hidden="true"
                                animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
                                transition={{ duration: 2.2, repeat: Infinity }}
                                style={{ color: palette.badgeText }}
                                className="pointer-events-none absolute -top-1 right-0 text-[10px] font-bold"
                            >
                                zZ
                            </motion.span>
                        )}
                    </motion.div>
                </div>
            </motion.div>

            {showStatus && (
                <div
                    style={{
                        borderColor: palette.primary,
                        backgroundColor: palette.bg,
                        color: palette.badgeText,
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold tracking-wide shadow-sm"
                >
                    <span
                        style={{ backgroundColor: palette.primary }}
                        className={`size-2 rounded-full ${
                            state === "listening" || state === "speaking" || state === "thinking"
                                ? "animate-pulse"
                                : ""
                        }`}
                    />
                    <span>{statusLabel}</span>
                </div>
            )}
        </div>
    );
}
