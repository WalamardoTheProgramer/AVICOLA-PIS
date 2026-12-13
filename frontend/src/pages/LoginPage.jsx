import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { api } from "../api.js";
import { useSession } from "../context/SessionContext.jsx";
import loginImage from "../assets/images/login-screen.webp";
import sanctuaryHero from "../assets/images/scenes/sanctuary_hero.jpg";
import frostedEgg from "../assets/images/scenes/frosted_egg.jpg";
import mascotLogo from "../assets/images/mascota.png";

const LOGIN_SCENES = [
    {
        src: sanctuaryHero,
        alt: "Santuario avícola arquitectónico con luz natural",
        tag: "Arquitectura Productiva",
        captionLead: "Cada galpón, en armonía y",
        captionAccent: "precisión",
    },
    {
        src: frostedEgg,
        alt: "Escultura minimalista de huevo dorado sobre travertino",
        tag: "Inteligencia JARVIS",
        captionLead: "Diagnósticos inteligentes para",
        captionAccent: "cada ciclo",
    },
    {
        src: loginImage,
        alt: "Pollitos agrupados en un galpón avícola",
        tag: "Sistema Zootécnico",
        captionLead: "Cada lote, con su",
        captionAccent: "información",
    },
];

export default function LoginPage() {
    const { setUser } = useSession();
    const navigate = useNavigate();
    const shouldReduceMotion = useReducedMotion();
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [passwordVisible, setPasswordVisible] = useState(false);
    const [sceneIdx, setSceneIdx] = useState(0);

    useEffect(() => {
        if (shouldReduceMotion) return undefined;
        const id = window.setInterval(() => {
            setSceneIdx((prev) => (prev + 1) % LOGIN_SCENES.length);
        }, 6200);
        return () => window.clearInterval(id);
    }, [shouldReduceMotion]);

    const currentScene = LOGIN_SCENES[sceneIdx];

    async function handleSubmit(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setError("");
        setSubmitting(true);
        try {
            const result = await api.login(
                form.get("email"),
                form.get("password"),
            );
            setUser(result.user);
            navigate("/dashboard", { replace: true });
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="min-h-screen text-ink">
            <section className="grid min-h-screen w-full lg:grid-cols-[1.02fr_0.98fr]">
                {/* Left Editorial Gate over translucent colonnade water canvas */}
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                    className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16"
                >
                    <header className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <motion.img
                                className="size-11 shrink-0 rounded-2xl border border-ink/10 bg-white/70 p-1 object-contain"
                                src={mascotLogo}
                                alt="Pollo JARVIS"
                                style={{ imageRendering: "pixelated" }}
                                animate={{ y: [0, -2.5, 0] }}
                                transition={{
                                    duration: 3.2,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                }}
                                whileHover={{ scale: 1.1, rotate: -5 }}
                            />
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-base font-bold tracking-tight text-ink">
                                    gestión
                                </span>
                                <span className="font-editorial text-xl text-ink">
                                    avícola<sup className="ml-0.5 font-sans text-[10px] font-semibold not-italic">®</sup>
                                </span>
                            </div>
                        </div>
                        <span className="hidden rounded-full border border-ink/15 bg-white/70 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-ink/60 sm:inline-block">
                            JARVIS AI Ready
                        </span>
                    </header>

                    <div className="mx-auto my-auto w-full max-w-md rounded-[2rem] border border-white/60 bg-white/60 p-7 shadow-[0_24px_56px_-24px_rgba(33,33,33,0.18)] backdrop-blur-md sm:p-9">
                        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-ink/60">
                            <span className="size-1.5 rounded-full bg-olive" />
                            00 · Portal de finca
                        </p>
                        <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.04]">
                            Acceder al{" "}
                            <span className="font-editorial font-normal text-ink/90">
                                ecosistema
                            </span>
                        </h1>
                        <p className="mb-8 mt-4 max-w-sm text-sm leading-6 text-ink/65 sm:text-base">
                            Registra la operación diaria, consulta curvas productivas y conversa con JARVIS en tiempo real.
                        </p>

                        <form className="grid gap-5" onSubmit={handleSubmit}>
                            <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-ink/70">
                                Correo electrónico
                                <input
                                    className="min-h-12 w-full rounded-xl border border-ink/15 bg-white/90 px-4 py-3 text-sm font-normal normal-case tracking-normal text-ink outline-none transition placeholder:text-ink/40 focus:border-ink focus-visible:ring-2 focus-visible:ring-ink/15"
                                    name="email"
                                    type="email"
                                    autoComplete="username"
                                    placeholder="correo@ejemplo.com"
                                    required
                                />
                            </label>
                            <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-ink/70">
                                Contraseña
                                <span className="relative block">
                                    <input
                                        className="min-h-12 w-full rounded-xl border border-ink/15 bg-white/90 px-4 py-3 pr-22 text-sm font-normal normal-case tracking-normal text-ink outline-none transition placeholder:text-ink/40 focus:border-ink focus-visible:ring-2 focus-visible:ring-ink/15"
                                        name="password"
                                        type={passwordVisible ? "text" : "password"}
                                        autoComplete="current-password"
                                        placeholder="Ingresa tu contraseña"
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="absolute inset-y-0 right-3 my-auto min-h-9 rounded-md px-2 text-[11px] font-bold uppercase tracking-wider text-ink/70 underline underline-offset-4 transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
                                        aria-label={
                                            passwordVisible
                                                ? "Ocultar contraseña"
                                                : "Mostrar contraseña"
                                        }
                                        aria-pressed={passwordVisible}
                                        onClick={() =>
                                            setPasswordVisible((visible) => !visible)
                                        }
                                    >
                                        {passwordVisible ? "Ocultar" : "Mostrar"}
                                    </button>
                                </span>
                            </label>
                            <motion.button
                                className="group mt-2 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-plaster transition-all duration-300 hover:bg-olive hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60"
                                aria-busy={submitting}
                                disabled={submitting}
                                whileHover={submitting ? undefined : { scale: 1.01 }}
                                whileTap={submitting ? undefined : { scale: 0.985 }}
                            >
                                {submitting ? (
                                    "Ingresando..."
                                ) : (
                                    <span className="pill-roll-track">
                                        <span className="pill-roll-primary">
                                            Ingresar <span aria-hidden="true">↘</span>
                                        </span>
                                        <span aria-hidden="true" className="pill-roll-clone">
                                            Ingresar <span>↘</span>
                                        </span>
                                    </span>
                                )}
                            </motion.button>
                        </form>

                        {error && (
                            <motion.p
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.22, ease: "easeOut" }}
                                className="mt-5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-800"
                                role="alert"
                            >
                                {error}
                            </motion.p>
                        )}
                    </div>

                    <footer className="flex items-center justify-between border-t border-ink/10 pt-4 text-xs text-ink/55">
                        <span>Acceso seguro para tu equipo avícola</span>
                        <span className="font-mono text-[11px]">AVICOLA-PIS</span>
                    </footer>
                </motion.div>

                {/* Right Obsidian Architectural Frame with Animated Cinema Scenes */}
                <motion.div
                    initial={{ opacity: 0, scale: 1.02 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.72, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                    className="relative hidden min-h-80 overflow-hidden bg-obsidian p-5 lg:block"
                >
                    <div className="relative h-full w-full overflow-hidden rounded-[2rem] border border-white/10">
                        {LOGIN_SCENES.map((sc, i) => {
                            const isActive = i === sceneIdx;
                            return (
                                <motion.img
                                    key={sc.tag}
                                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                                    src={sc.src}
                                    alt={sc.alt}
                                    initial={false}
                                    animate={{
                                        opacity: isActive ? 0.92 : 0,
                                        scale: shouldReduceMotion ? 1 : isActive ? 1.01 : 1.08,
                                    }}
                                    transition={{
                                        opacity: { duration: 0.85, ease: "easeInOut" },
                                        scale: { duration: 6.2, ease: "easeOut" },
                                    }}
                                    style={{ zIndex: isActive ? 1 : 0 }}
                                />
                            );
                        })}
                        <div
                            aria-hidden="true"
                            className="absolute inset-0 z-10 bg-gradient-to-t from-obsidian/92 via-obsidian/25 to-obsidian/35"
                        />
                        <div className="absolute inset-x-10 top-8 z-20 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80">
                            <span>{currentScene.tag}</span>
                            <span>
                                0{sceneIdx + 1} / 0{LOGIN_SCENES.length} · EST. 2026
                            </span>
                        </div>
                        <div className="absolute inset-x-10 bottom-10 z-20 flex items-end justify-between gap-6 xl:inset-x-12 xl:bottom-12">
                            <div className="max-w-lg">
                                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-light-green">
                                    Precisión operativa
                                </p>
                                <p className="mt-2 text-3xl font-semibold leading-tight text-white xl:text-4xl">
                                    {currentScene.captionLead}{" "}
                                    <span className="font-editorial text-4xl font-normal text-light-green xl:text-5xl">
                                        {currentScene.captionAccent}
                                    </span>{" "}
                                    en un solo lugar.
                                </p>
                            </div>
                            <div className="flex shrink-0 gap-1.5 pb-1">
                                {LOGIN_SCENES.map((sc, i) => (
                                    <button
                                        key={sc.tag}
                                        type="button"
                                        aria-label={`Escena ${i + 1}`}
                                        onClick={() => setSceneIdx(i)}
                                        className={`h-1.5 rounded-full transition-all duration-300 ${
                                            i === sceneIdx
                                                ? "w-7 bg-light-green"
                                                : "w-2 bg-white/35 hover:bg-white/65"
                                        }`}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                </motion.div>
            </section>
        </main>
    );
}
