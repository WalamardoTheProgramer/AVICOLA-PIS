import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useJarvis } from "../context/JarvisContext.jsx";
import chickBody from "../assets/images/rig/chick_body.png";
import chickWingLeft from "../assets/images/rig/chick_wing_left.png";
import chickWingRight from "../assets/images/rig/chick_wing_right.png";
import chickFootLeft from "../assets/images/rig/chick_foot_left.png";
import chickFootRight from "../assets/images/rig/chick_foot_right.png";
import chickEyesBlink from "../assets/images/rig/chick_eyes_blink.png";
import chickBeakOpen from "../assets/images/rig/chick_beak_open.png";
import jarvisNormalSprite from "../assets/images/jarvis_normal_doom.png";

export const JARVIS_THEMES = {
    gold: {
        label: "Ámbar Solar",
        primary: "#c98a2c",
        rgb: [201, 138, 44],
        glow: "rgba(201, 138, 44, 0.28)",
        ring: "rgba(201, 138, 44, 0.52)",
        bg: "rgba(255, 252, 245, 0.72)",
        badgeText: "#3f2e12",
    },
    olive: {
        label: "Salvia Finca",
        primary: "#6f8254",
        rgb: [111, 130, 84],
        glow: "rgba(111, 130, 84, 0.28)",
        ring: "rgba(111, 130, 84, 0.55)",
        bg: "rgba(248, 250, 244, 0.72)",
        badgeText: "#28331c",
    },
    cyan: {
        label: "Agua Cristal",
        primary: "#3b8ea5",
        rgb: [59, 142, 165],
        glow: "rgba(59, 142, 165, 0.26)",
        ring: "rgba(59, 142, 165, 0.52)",
        bg: "rgba(244, 250, 252, 0.72)",
        badgeText: "#163b47",
    },
    red: {
        label: "Terracota",
        primary: "#b85649",
        rgb: [184, 86, 73],
        glow: "rgba(184, 86, 73, 0.26)",
        ring: "rgba(184, 86, 73, 0.5)",
        bg: "rgba(253, 246, 245, 0.72)",
        badgeText: "#4f1e18",
    },
    green: {
        label: "Botánico",
        primary: "#3d8b6b",
        rgb: [61, 139, 107],
        glow: "rgba(61, 139, 107, 0.26)",
        ring: "rgba(61, 139, 107, 0.5)",
        bg: "rgba(244, 251, 248, 0.72)",
        badgeText: "#153d2c",
    },
    purple: {
        label: "Lavanda Bruma",
        primary: "#7b6ba8",
        rgb: [123, 107, 168],
        glow: "rgba(123, 107, 168, 0.26)",
        ring: "rgba(123, 107, 168, 0.5)",
        bg: "rgba(248, 246, 252, 0.72)",
        badgeText: "#2c2247",
    },
    white: {
        label: "Marfil Perla",
        primary: "#52524e",
        rgb: [82, 82, 78],
        glow: "rgba(82, 82, 78, 0.22)",
        ring: "rgba(82, 82, 78, 0.45)",
        bg: "rgba(255, 255, 255, 0.76)",
        badgeText: "#212121",
    },
};

const STATE_LABELS = {
    idle: "JARVIS // en línea",
    listening: "Escuchando…",
    thinking: "Procesando…",
    speaking: "Hablando…",
    muted: "En espera",
};

const SIZE_MAP = {
    xs: { box: 52, chick: 38 },
    sm: { box: 72, chick: 52 },
    md: { box: 108, chick: 78 },
    lg: { box: 168, chick: 122 },
    xl: { box: 232, chick: 168 },
};

export default function JarvisChickenAvatar({
    state = "idle",
    audioLevel = 0,
    theme = "olive",
    size = "md",
    surface = "light",
    showStatus = false,
    interactive = true,
    onClick,
    className = "",
    badgeText,
    normalMode,
}) {
    const jarvisCtx = useJarvis();
    const isNormalMode = normalMode ?? Boolean(jarvisCtx?.normalMode);
    const shouldReduceMotion = useReducedMotion();
    const canvasRef = useRef(null);
    const [hovered, setHovered] = useState(false);
    const [flappingBurst, setFlappingBurst] = useState(false);
    const [blinking, setBlinking] = useState(false);
    const [beakOpen, setBeakOpen] = useState(false);
    const stateRef = useRef(state);
    const levelRef = useRef(audioLevel);
    const themeRef = useRef(theme);
    const surfaceRef = useRef(surface);

    stateRef.current = state;
    levelRef.current = audioLevel;
    themeRef.current = theme;
    surfaceRef.current = surface;

    const palette = JARVIS_THEMES[theme] ?? JARVIS_THEMES.olive;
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

    // Luminous horological orbital halo & reactive sound waves (open translucent design, no dark box!)
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext("2d");
        if (!ctx) return undefined;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const total = dims.box;
        canvas.width = total * dpr;
        canvas.height = total * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const particleCount = size === "xs" ? 8 : size === "sm" ? 12 : 20;
        const particles = Array.from({ length: particleCount }, (_, i) => ({
            angle: (Math.PI * 2 * i) / particleCount,
            orbit: 0.38 + (i % 3) * 0.038,
            speed: (0.3 + (i % 4) * 0.14) * (i % 2 === 0 ? 1 : -1),
            radius: size === "xs" ? 0.9 : 1.15 + (i % 3) * 0.4,
            phase: i * 0.8,
        }));

        let animId = 0;
        let t = 0;
        let smoothLevel = 0;

        function drawFrame() {
            const st = stateRef.current;
            const targetLevel = Math.max(0, Math.min(1, levelRef.current || 0));
            smoothLevel += (targetLevel - smoothLevel) * 0.22;
            const pal = JARVIS_THEMES[themeRef.current] ?? JARVIS_THEMES.olive;
            const [r, g, b] = pal.rgb;
            const isDarkSurface = surfaceRef.current === "dark";

            const speedMul =
                st === "thinking"
                    ? 2.4
                    : st === "speaking"
                      ? 1.6 + smoothLevel * 2.1
                      : st === "listening"
                        ? 1.35
                        : st === "muted"
                          ? 0.25
                          : 0.55;

            t += 0.016 * speedMul;

            ctx.clearRect(0, 0, total, total);
            const cx = total / 2;
            const cy = total / 2;
            const baseR = total * 0.43;

            // Soft open radial sunlight halo behind chick (never a hard opaque disc)
            const glowAlpha =
                st === "muted"
                    ? 0.1
                    : st === "speaking"
                      ? 0.26 + smoothLevel * 0.25
                      : st === "listening"
                        ? 0.22 + Math.sin(t * 3.2) * 0.06
                        : st === "thinking"
                          ? 0.24
                          : 0.16;

            const rad = ctx.createRadialGradient(
                cx,
                cy,
                baseR * 0.12,
                cx,
                cy,
                baseR * (1.08 + smoothLevel * 0.14),
            );
            rad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${glowAlpha})`);
            rad.addColorStop(0.55, `rgba(255, 255, 255, ${isDarkSurface ? 0.06 : 0.35})`);
            rad.addColorStop(1, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = rad;
            ctx.beginPath();
            ctx.arc(cx, cy, baseR * 1.15, 0, Math.PI * 2);
            ctx.fill();

            // Fine architectural watchmaking concentric orbits
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(t * 0.55);
            ctx.strokeStyle = isDarkSurface
                ? `rgba(${r}, ${g}, ${b}, ${st === "muted" ? 0.25 : 0.65})`
                : `rgba(${r}, ${g}, ${b}, ${st === "muted" ? 0.2 : 0.52})`;
            ctx.lineWidth = size === "xs" ? 1 : 1.15;
            const ringR =
                baseR *
                (0.94 +
                    (st === "speaking"
                        ? smoothLevel * 0.1
                        : st === "listening"
                          ? Math.sin(t * 3) * 0.04
                          : 0));
            ctx.setLineDash([ringR * 0.68, ringR * 0.26, ringR * 0.16, ringR * 0.22]);
            ctx.beginPath();
            ctx.arc(0, 0, ringR, 0, Math.PI * 2);
            ctx.stroke();

            // Ultra-thin inner counter-rotating hairline ring
            ctx.rotate(-t * 1.1);
            ctx.strokeStyle = isDarkSurface
                ? `rgba(255, 255, 255, ${st === "speaking" ? 0.45 : 0.22})`
                : `rgba(33, 33, 33, ${st === "speaking" ? 0.24 + smoothLevel * 0.2 : 0.14})`;
            ctx.lineWidth = 0.85;
            ctx.setLineDash([ringR * 0.35, ringR * 0.32]);
            ctx.beginPath();
            ctx.arc(0, 0, ringR * 0.86, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // Expanding gentle voice / listening ripple
            if ((st === "listening" || st === "speaking") && !shouldReduceMotion) {
                const waveProgress = (t * 0.82) % 1;
                const waveR = baseR * (0.76 + waveProgress * (0.34 + smoothLevel * 0.18));
                const waveAlpha = (1 - waveProgress) * (st === "speaking" ? 0.42 : 0.32);
                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${waveAlpha})`;
                ctx.lineWidth = 1.25;
                ctx.setLineDash([]);
                ctx.beginPath();
                ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Delicate floating light dust particles
            if (!shouldReduceMotion) {
                for (const p of particles) {
                    const a = p.angle + t * p.speed;
                    const wobble = Math.sin(t * 2 + p.phase) * 0.025;
                    const dist =
                        total *
                        (p.orbit + wobble + (st === "speaking" ? smoothLevel * 0.06 : 0));
                    const px = cx + Math.cos(a) * dist;
                    const py = cy + Math.sin(a) * dist;
                    const alpha =
                        st === "muted"
                            ? 0.15
                            : 0.32 + 0.38 * Math.sin(t * 2.5 + p.phase);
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
    const isDark = surface === "dark";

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
                whileHover={interactive ? { scale: 1.05 } : undefined}
                whileTap={interactive ? { scale: 0.94 } : undefined}
                style={{
                    width: dims.box,
                    height: dims.box,
                }}
                className={`relative grid place-items-center rounded-full bg-white/30 backdrop-blur-[3px] transition-shadow duration-300 ${
                    isDark ? "border border-white/15 bg-white/5" : "border border-ink/10"
                } ${
                    interactive
                        ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 focus-visible:ring-offset-2"
                        : ""
                }`}
            >
                <canvas
                    ref={canvasRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                />

                {isNormalMode ? (
                    <motion.div
                        animate={bodyAnimate}
                        transition={bodyTransition}
                        style={{
                            width: dims.chick * 1.12,
                            height: dims.chick * 1.12,
                            transformOrigin: "50% 78%",
                            filter:
                                state === "muted"
                                    ? "grayscale(0.45) brightness(0.88)"
                                    : `drop-shadow(0 8px 18px ${palette.glow})`,
                        }}
                        className="relative z-10 flex items-center justify-center"
                    >
                        <img
                            src={jarvisNormalSprite}
                            alt="JARVIS Modo Normal"
                            draggable={false}
                            style={pixelStyle}
                            className="pointer-events-none h-full w-full object-contain"
                        />
                    </motion.div>
                ) : (
                    /* Articulated Pixel-Art Chicken Rig */
                    <div
                        className="relative z-10"
                        style={{
                            width: dims.chick,
                            height: dims.chick * (1280 / 1080),
                        }}
                    >
                        <motion.img
                            src={chickFootLeft}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            animate={leftFootAnimate}
                            transition={footTransition}
                            style={{ ...pixelStyle, transformOrigin: "31% 90%" }}
                            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                        />
                        <motion.img
                            src={chickFootRight}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            animate={rightFootAnimate}
                            transition={footTransition}
                            style={{ ...pixelStyle, transformOrigin: "69% 90%" }}
                            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                        />

                        <motion.div
                            animate={bodyAnimate}
                            transition={bodyTransition}
                            style={{
                                transformOrigin: "50% 78%",
                                filter:
                                    state === "muted"
                                        ? "grayscale(0.45) brightness(0.88)"
                                        : `drop-shadow(0 8px 18px ${palette.glow})`,
                            }}
                            className="relative h-full w-full"
                        >
                            <motion.img
                                src={chickWingLeft}
                                alt=""
                                aria-hidden="true"
                                draggable={false}
                                animate={leftWingAnimate}
                                transition={wingTransition}
                                style={{ ...pixelStyle, transformOrigin: "22% 56%" }}
                                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                            />
                            <motion.img
                                src={chickWingRight}
                                alt=""
                                aria-hidden="true"
                                draggable={false}
                                animate={rightWingAnimate}
                                transition={wingTransition}
                                style={{ ...pixelStyle, transformOrigin: "78% 56%" }}
                                className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                            />
                            <img
                                src={chickBody}
                                alt="Pollo JARVIS"
                                draggable={false}
                                style={pixelStyle}
                                className="pointer-events-none relative h-full w-full object-contain"
                            />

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

                            {state === "muted" && !shouldReduceMotion && (
                                <motion.span
                                    aria-hidden="true"
                                    animate={{ y: [0, -5, 0], opacity: [0.4, 0.9, 0.4] }}
                                    transition={{ duration: 2.2, repeat: Infinity }}
                                    className="pointer-events-none absolute -top-1 right-0 text-[10px] font-bold text-ink/60"
                                >
                                    zZ
                                </motion.span>
                            )}
                        </motion.div>
                    </div>
                )}
            </motion.div>

            {showStatus && (
                <div
                    className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide backdrop-blur-md ${
                        isDark
                            ? "border-white/20 bg-white/10 text-white"
                            : "border-ink/12 bg-white/80 text-ink shadow-xs"
                    }`}
                >
                    <span
                        style={{ backgroundColor: palette.primary }}
                        className={`size-1.5 rounded-full ${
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
