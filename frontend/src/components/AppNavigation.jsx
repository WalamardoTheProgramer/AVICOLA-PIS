import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api } from "../api.js";
import { useSession } from "../context/SessionContext.jsx";

const recordPaths = ["/registro-diario", "/pesajes", "/eventos-sanitarios"];

const primaryLinks = [
    { to: "/dashboard", label: "Resumen", end: true },
    { to: "/lotes", label: "Lotes" },
    { to: "/registro-diario", label: "Registro" },
    { to: "/indicadores", label: "Indicadores" },
    { to: "/administracion", label: "Administración", adminOnly: true },
    { to: "/asistente", label: "JARVIS IA" },
];

const allSections = [
    { num: "01", to: "/dashboard", label: "Resumen", sub: "Vista panorámica & KPIs", end: true },
    { num: "02", to: "/lotes", label: "Lotes", sub: "Ciclo productivo & galpones" },
    { num: "03", to: "/registro-diario", label: "Registro diario", sub: "Alimento, agua, postura y bajas" },
    { num: "04", to: "/pesajes", label: "Pesajes", sub: "Muestreo & uniformidad semanal" },
    { num: "05", to: "/eventos-sanitarios", label: "Eventos sanitarios", sub: "Vacunas, vitaminas y alertas" },
    { num: "06", to: "/indicadores", label: "Indicadores", sub: "Curva estándar zootécnica" },
    { num: "07", to: "/desviaciones", label: "Desviaciones", sub: "Alertas preventivas & críticas" },
    { num: "08", to: "/planes-accion", label: "Planes de acción", sub: "Seguimiento correctivo del equipo" },
    { num: "09", to: "/asistente", label: "JARVIS IA", sub: "Control neural por voz & diagnósticos" },
];

export default function AppNavigation() {
    const { user, setUser } = useSession();
    const navigate = useNavigate();
    const location = useLocation();
    const shouldReduceMotion = useReducedMotion();
    const [error, setError] = useState("");
    const [drawerOpen, setDrawerOpen] = useState(false);

    useEffect(() => {
        setDrawerOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        if (!drawerOpen) return undefined;
        const onKey = (e) => {
            if (e.key === "Escape") setDrawerOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [drawerOpen]);

    async function handleLogout() {
        setError("");
        try {
            await api.logout();
            setUser(null);
            navigate("/login", { replace: true });
        } catch (logoutError) {
            setError(logoutError.message);
        }
    }

    const drawerLinks =
        user?.rol === "ADMINISTRADOR"
            ? [
                  ...allSections,
                  {
                      num: "10",
                      to: "/administracion",
                      label: "Administración",
                      sub: "Galpones, líneas genéticas & alimento",
                  },
                  {
                      num: "11",
                      to: "/usuarios",
                      label: "Usuarios",
                      sub: "Permisos & operadores de finca",
                  },
              ]
            : allSections;

    return (
        <>
            <header className="unseen-sticky-fade sticky top-0 z-30 border-b border-ink/8">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center justify-between gap-4">
                        {/* Unseen-inspired Mixed-Font Wordmark */}
                        <Link
                            to="/dashboard"
                            className="group inline-flex min-w-0 items-baseline gap-1.5 rounded-full py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                        >
                            <span className="text-base font-bold tracking-tight text-ink sm:text-lg">
                                gestión
                            </span>
                            <span className="font-editorial text-xl text-ink sm:text-2xl">
                                avícola<sup className="ml-0.5 font-sans text-[10px] font-semibold not-italic">®</sup>
                            </span>
                        </Link>

                        {/* Center-Right Clean Inline Morph Links (Desktop) */}
                        <nav
                            aria-label="Accesos principales"
                            className="hidden items-center gap-1 lg:flex"
                        >
                            {primaryLinks
                                .filter(
                                    ({ adminOnly }) =>
                                        !adminOnly ||
                                        user?.rol === "ADMINISTRADOR",
                                )
                                .map(({ to, label, end }) => (
                                    <NavLink
                                        key={to}
                                        to={to}
                                        end={end}
                                        className={({ isActive }) => {
                                            const active =
                                                to === "/registro-diario"
                                                    ? recordPaths.includes(
                                                          location.pathname,
                                                      )
                                                    : isActive;
                                            return `group relative inline-flex items-center rounded-full px-3.5 py-1.5 text-sm transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 ${
                                                active
                                                    ? "bg-ink text-plaster font-semibold"
                                                    : "border border-transparent text-ink/75 hover:border-ink/20 hover:bg-white/60 hover:text-ink"
                                            }`;
                                        }}
                                    >
                                        {({ isActive }) => {
                                            const active =
                                                to === "/registro-diario"
                                                    ? recordPaths.includes(
                                                          location.pathname,
                                                      )
                                                    : isActive;
                                            return active ? (
                                                <span>{label}</span>
                                            ) : (
                                                <span className="pill-roll-track">
                                                    <span className="pill-roll-primary font-medium">
                                                        {label}
                                                    </span>
                                                    <span
                                                        aria-hidden="true"
                                                        className="pill-roll-clone font-editorial text-base leading-none"
                                                    >
                                                        {label}
                                                    </span>
                                                </span>
                                            );
                                        }}
                                    </NavLink>
                                ))}
                        </nav>

                        {/* Right Controls: User Chip + Circular Unseen Two-Dot Menu Toggle */}
                        <div className="flex shrink-0 items-center gap-2.5">
                            <span className="hidden items-center gap-2 rounded-full border border-ink/12 bg-white/70 px-3 py-1 backdrop-blur-sm sm:inline-flex">
                                <span className="grid size-6 place-items-center rounded-full bg-ink text-[11px] font-bold text-plaster">
                                    {user?.nombre?.slice(0, 1).toUpperCase() ?? "U"}
                                </span>
                                <span className="max-w-32 truncate text-xs font-semibold text-ink">
                                    {user?.nombre}
                                </span>
                            </span>

                            <motion.button
                                type="button"
                                onClick={() => setDrawerOpen((o) => !o)}
                                aria-expanded={drawerOpen}
                                aria-controls="unseen-menu-drawer"
                                aria-label={drawerOpen ? "Cerrar menú" : "Abrir menú de secciones"}
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.94 }}
                                className="inline-flex size-10 items-center justify-center rounded-full border border-ink/15 bg-white text-ink shadow-sm transition-colors hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                            >
                                {drawerOpen ? (
                                    <span className="text-sm font-bold leading-none">✕</span>
                                ) : (
                                    <span aria-hidden="true" className="flex items-center gap-1">
                                        <span className="size-1 rounded-full bg-ink" />
                                        <span className="size-1 rounded-full bg-ink" />
                                    </span>
                                )}
                            </motion.button>
                        </div>
                    </div>

                    {error && (
                        <p role="alert" className="pb-2 text-xs font-medium text-red-700">
                            No se pudo cerrar la sesión: {error}
                        </p>
                    )}
                </div>
            </header>

            {/* Asymmetric Architectural Menu Drawer rendered in document.body to escape page motion stacking contexts */}
            {typeof document !== "undefined" &&
                createPortal(
                    <AnimatePresence>
                        {drawerOpen && (
                            <div
                                id="unseen-menu-drawer"
                                role="dialog"
                                aria-modal="true"
                                aria-label="Mapa de navegación"
                                className="fixed inset-0 z-[70] flex justify-end"
                            >
                        {/* Left Translucent Architectural Window Strip */}
                        <motion.button
                            type="button"
                            aria-label="Cerrar menú"
                            onClick={() => setDrawerOpen(false)}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: shouldReduceMotion ? 0 : 0.28 }}
                            className="h-full w-12 shrink-0 cursor-pointer bg-obsidian/35 backdrop-blur-[2px] sm:w-20"
                        />

                        {/* Main Drawer Panel (~92% width) */}
                        <motion.aside
                            initial={{ x: "100%" }}
                            animate={{ x: 0 }}
                            exit={{ x: "100%" }}
                            transition={{
                                duration: shouldReduceMotion ? 0 : 0.42,
                                ease: [0.22, 1, 0.36, 1],
                            }}
                            className="relative flex h-full flex-1 flex-col justify-between overflow-y-auto border-l border-white/10 bg-obsidian px-6 py-7 text-plaster shadow-2xl sm:px-12 sm:py-10"
                        >
                            <div className="flex items-center justify-between border-b border-white/10 pb-5">
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-light-green">
                                        Navegación integral · AVICOLA-PIS
                                    </p>
                                    <p className="mt-1 font-editorial text-2xl text-white">
                                        Todos los apartados
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setDrawerOpen(false)}
                                    className="inline-flex size-10 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white hover:text-ink"
                                    aria-label="Cerrar menú"
                                >
                                    ✕
                                </button>
                            </div>

                            <nav
                                aria-label="Menú completo"
                                className="my-6 grid gap-2 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-3"
                            >
                                {drawerLinks.map((item, idx) => (
                                    <motion.div
                                        key={item.to}
                                        initial={{ opacity: 0, y: 12 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{
                                            delay: shouldReduceMotion ? 0 : 0.06 + idx * 0.025,
                                            duration: 0.35,
                                            ease: [0.22, 1, 0.36, 1],
                                        }}
                                    >
                                        <NavLink
                                            to={item.to}
                                            end={item.end}
                                            onClick={() => setDrawerOpen(false)}
                                            className={({ isActive }) =>
                                                `group flex items-baseline justify-between gap-4 border-b border-white/10 py-3 transition-colors ${
                                                    isActive
                                                        ? "text-light-green"
                                                        : "text-white/85 hover:text-white"
                                                }`
                                            }
                                        >
                                            {({ isActive }) => (
                                                <>
                                                    <div className="flex min-w-0 items-baseline gap-3">
                                                        <span className="text-[11px] font-semibold tracking-wider text-white/40">
                                                            {item.num}
                                                        </span>
                                                        <span
                                                            className={`truncate text-2xl transition-all duration-300 sm:text-3xl ${
                                                                isActive
                                                                    ? "font-sans font-semibold underline decoration-light-green/70 underline-offset-8"
                                                                    : "font-editorial group-hover:translate-x-1.5"
                                                            }`}
                                                        >
                                                            {item.label}
                                                        </span>
                                                    </div>
                                                    <span className="hidden text-xs text-white/45 transition-colors group-hover:text-white/80 md:inline">
                                                        {item.sub} ↘
                                                    </span>
                                                </>
                                            )}
                                        </NavLink>
                                    </motion.div>
                                ))}
                            </nav>

                            <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5 text-xs text-white/60">
                                <div>
                                    <p className="font-semibold text-white">
                                        {user?.nombre} ·{" "}
                                        <span className="text-light-green">
                                            {user?.rol === "ADMINISTRADOR" ? "Administrador" : "Operador"}
                                        </span>
                                    </p>
                                    <p className="mt-0.5">
                                        Asistente Pollo JARVIS integrado en tiempo real
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="group inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-white hover:text-ink"
                                >
                                    <span>Cerrar sesión</span>
                                    <span aria-hidden="true">↘</span>
                                </button>
                            </footer>
                        </motion.aside>
                    </div>
                        )}
                    </AnimatePresence>,
                    document.body,
                )}
        </>
    );
}
