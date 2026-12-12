import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import sanctuaryHero from "../assets/images/scenes/sanctuary_hero.jpg";
import frostedEgg from "../assets/images/scenes/frosted_egg.jpg";
import precisionSensor from "../assets/images/scenes/precision_sensor.jpg";
import harvestSteps from "../assets/images/scenes/harvest_steps.jpg";

const SCENES = [
    {
        id: "sanctuary",
        index: "01",
        category: "Infraestructura",
        title: "Galpones y Ciclos",
        subtitle: "Gestión de lotes y población en tiempo real",
        description:
            "Supervisión limpia de cada galpón desde el ingreso de aves, control ambiental de cama y cortinas hasta el cierre de ciclo.",
        image: sanctuaryHero,
        route: "/lotes",
        cta: "Explorar lotes",
    },
    {
        id: "frosted",
        index: "02",
        category: "Inteligencia",
        title: "Núcleo Predictivo",
        subtitle: "Diagnósticos JARVIS y curvas estándar",
        description:
            "Comparación automática del crecimiento semanal contra las metas genéticas para anticipar desviaciones preventivas o críticas.",
        image: frostedEgg,
        route: "/indicadores",
        cta: "Ver indicadores",
    },
    {
        id: "sensor",
        index: "03",
        category: "Telemetría",
        title: "Registro de Precisión",
        subtitle: "Consumo de alimento, agua y sanidad diaria",
        description:
            "Captura ágil de ración servida, hidratación, mortalidad, vacunas y eventos sanitarios con actualización instantánea.",
        image: precisionSensor,
        route: "/registro-diario",
        cta: "Registrar jornada",
    },
    {
        id: "harvest",
        index: "04",
        category: "Producción",
        title: "Postura y Calidad",
        subtitle: "Rendimiento integral y planes de acción",
        description:
            "Trazabilidad de producción de huevos, porcentaje de rotura y asignación inmediata de tareas correctivas al equipo.",
        image: harvestSteps,
        route: "/planes-accion",
        cta: "Ver planes de acción",
    },
];

const CATEGORIES = [
    { id: "Todos", label: "Todos", count: 4 },
    { id: "Infraestructura", label: "Infraestructura", count: 1 },
    { id: "Inteligencia", label: "Inteligencia", count: 1 },
    { id: "Telemetría", label: "Telemetría", count: 1 },
    { id: "Producción", label: "Producción", count: 1 },
];

export default function UnseenShowcaseGallery() {
    const shouldReduceMotion = useReducedMotion();
    const [activeCategory, setActiveCategory] = useState("Todos");
    const [lightboxScene, setLightboxScene] = useState(null);

    const visibleScenes =
        activeCategory === "Todos"
            ? SCENES
            : SCENES.filter((s) => s.category === activeCategory);

    return (
        <>
            <section aria-label="Galería arquitectónica del sistema" className="space-y-6">
                {/* Editorial Header + Unseen Capsule Filters */}
                <div className="flex flex-col gap-4 border-b border-ink/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-ink/55">
                            <span className="size-1.5 rounded-full bg-olive" />
                            Escenas visuales · Estética productiva
                        </p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                            Arquitectura de{" "}
                            <span className="font-editorial font-normal">
                                tu operación
                            </span>
                        </h2>
                    </div>

                    <div
                        role="tablist"
                        aria-label="Filtrar escenas"
                        className="flex flex-wrap gap-1.5 rounded-full border border-ink/10 bg-white/75 p-1 backdrop-blur-sm"
                    >
                        {CATEGORIES.map((cat) => {
                            const active = activeCategory === cat.id;
                            return (
                                <button
                                    key={cat.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setActiveCategory(cat.id)}
                                    className={`inline-flex items-baseline gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 ${
                                        active
                                            ? "bg-ink text-plaster"
                                            : "text-ink/70 hover:text-ink"
                                    }`}
                                >
                                    <span>{cat.label}</span>
                                    <sup className="font-mono text-[9px] opacity-65">
                                        {cat.count}
                                    </sup>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Unseen-Signature Asymmetric Rounded-Top Motion Cards */}
                <div className="grid gap-6 md:grid-cols-2">
                    <AnimatePresence mode="popLayout">
                        {visibleScenes.map((scene, idx) => (
                            <motion.article
                                key={scene.id}
                                layout
                                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.96 }}
                                transition={{
                                    duration: 0.45,
                                    delay: idx * 0.05,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                                whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                                className="group relative overflow-hidden rounded-t-[2rem] rounded-b-xl border border-ink/10 bg-white/78 text-ink shadow-[0_20px_50px_-28px_rgba(33,33,33,0.18)] backdrop-blur-md"
                            >
                                {/* Cinematic Ken Burns Animated Photography Viewport */}
                                <div className="relative aspect-[16/10] w-full overflow-hidden">
                                    <motion.img
                                        src={scene.image}
                                        alt={scene.title}
                                        className="h-full w-full object-cover"
                                        animate={
                                            shouldReduceMotion
                                                ? undefined
                                                : {
                                                      scale: [1.02, 1.09, 1.02],
                                                      x: idx % 2 === 0 ? [0, -10, 0] : [0, 10, 0],
                                                  }
                                        }
                                        transition={{
                                            duration: 16 + idx * 2,
                                            repeat: Infinity,
                                            ease: "easeInOut",
                                        }}
                                    />
                                    <div
                                        aria-hidden="true"
                                        className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent transition-opacity duration-500 group-hover:opacity-90"
                                    />

                                    {/* Top Index + Expand Button */}
                                    <div className="absolute inset-x-5 top-5 flex items-center justify-between">
                                        <span className="rounded-full border border-white/25 bg-black/30 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white backdrop-blur-md">
                                            {scene.index} · {scene.category}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setLightboxScene(scene)}
                                            aria-label={`Ampliar escena ${scene.title}`}
                                            className="rounded-full border border-white/30 bg-black/30 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md transition hover:bg-white hover:text-ink"
                                        >
                                            Vista cine ↗
                                        </button>
                                    </div>

                                    {/* Bottom-left Editorial Caption overlay (Unseen Project Card Signature) */}
                                    <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4">
                                        <div>
                                            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-light-green">
                                                {scene.subtitle}
                                            </p>
                                            <h3 className="mt-1 font-editorial text-3xl text-white sm:text-4xl">
                                                {scene.title}
                                            </h3>
                                        </div>
                                    </div>
                                </div>

                                {/* Clean Frosted Glass Description & Direct Route Pill */}
                                <div className="flex flex-col justify-between gap-4 border-t border-ink/8 p-5 sm:flex-row sm:items-center sm:px-6">
                                    <p className="max-w-md text-xs leading-5 text-ink/70">
                                        {scene.description}
                                    </p>
                                    <Link
                                        to={scene.route}
                                        className="group/btn inline-flex shrink-0 items-center justify-center rounded-full bg-ink px-4 py-2 text-xs font-semibold text-plaster transition hover:bg-olive hover:text-ink"
                                    >
                                        <span className="pill-roll-track">
                                            <span className="pill-roll-primary">
                                                {scene.cta} <span aria-hidden="true">↘</span>
                                            </span>
                                            <span aria-hidden="true" className="pill-roll-clone">
                                                {scene.cta} <span>↘</span>
                                            </span>
                                        </span>
                                    </Link>
                                </div>
                            </motion.article>
                        ))}
                    </AnimatePresence>
                </div>
            </section>

            {/* Cinema Lightbox Modal */}
            <AnimatePresence>
                {lightboxScene && (
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-label={lightboxScene.title}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setLightboxScene(null)}
                        className="fixed inset-0 z-[70] grid place-items-center bg-obsidian/90 p-4 backdrop-blur-md sm:p-8"
                    >
                        <motion.div
                            initial={{ scale: 0.94, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-4xl overflow-hidden rounded-[2rem] border border-white/15 bg-obsidian text-white shadow-2xl"
                        >
                            <div className="relative aspect-[16/9] w-full overflow-hidden">
                                <motion.img
                                    src={lightboxScene.image}
                                    alt={lightboxScene.title}
                                    className="h-full w-full object-cover"
                                    animate={
                                        shouldReduceMotion
                                            ? undefined
                                            : { scale: [1, 1.07, 1] }
                                    }
                                    transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
                                />
                                <button
                                    type="button"
                                    onClick={() => setLightboxScene(null)}
                                    className="absolute right-5 top-5 inline-flex size-10 items-center justify-center rounded-full bg-white text-sm font-bold text-ink shadow-lg transition hover:bg-light-green"
                                    aria-label="Cerrar vista cine"
                                >
                                    ✕
                                </button>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-4 p-6">
                                <div>
                                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-light-green">
                                        {lightboxScene.index} · {lightboxScene.category}
                                    </p>
                                    <h3 className="mt-1 font-editorial text-3xl text-white">
                                        {lightboxScene.title}
                                    </h3>
                                    <p className="mt-1 text-sm text-white/70">
                                        {lightboxScene.description}
                                    </p>
                                </div>
                                <Link
                                    to={lightboxScene.route}
                                    onClick={() => setLightboxScene(null)}
                                    className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-ink transition hover:bg-light-green"
                                >
                                    {lightboxScene.cta} ↘
                                </Link>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
