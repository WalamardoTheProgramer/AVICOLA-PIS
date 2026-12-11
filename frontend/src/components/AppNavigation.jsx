import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api } from "../api.js";
import { useSession } from "../context/SessionContext.jsx";

const navigationLinks = [
    { to: "/dashboard", label: "Resumen", end: true },
    { to: "/lotes", label: "Lotes" },
    { to: "/registro-diario", label: "Registros" },
    { to: "/indicadores", label: "Indicadores y alertas" },
    { to: "/planes-accion", label: "Planes de acción" },
];
const recordPaths = ["/registro-diario", "/pesajes", "/eventos-sanitarios"];

function getNavigationLinkClass(isActive) {
    return `rounded-xl px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive ${
        isActive
            ? "bg-cream text-slate-900"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
    }`;
}

function NavigationItems({ user, onNavigate, pathname }) {
    return (
        <>
            {navigationLinks.map(({ to, label, end }) => (
                <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                        getNavigationLinkClass(
                            to === "/registro-diario"
                                ? recordPaths.includes(pathname)
                                : isActive,
                        )
                    }
                >
                    {label}
                </NavLink>
            ))}
            {user?.rol === "ADMINISTRADOR" && (
                <NavLink
                    to="/administracion"
                    onClick={onNavigate}
                    className={({ isActive }) =>
                        getNavigationLinkClass(isActive)
                    }
                >
                    Administración
                </NavLink>
            )}
            {user?.rol === "ADMINISTRADOR" && (
                <NavLink
                    to="/usuarios"
                    onClick={onNavigate}
                    className={({ isActive }) =>
                        getNavigationLinkClass(isActive)
                    }
                >
                    Usuarios
                </NavLink>
            )}
        </>
    );
}

export default function AppNavigation() {
    const { user, setUser } = useSession();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const shouldReduceMotion = useReducedMotion();
    const [error, setError] = useState("");
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const mobileMenuButtonRef = useRef(null);

    useEffect(() => {
        setMobileMenuOpen(false);
    }, [pathname]);

    useEffect(() => {
        if (!mobileMenuOpen) return undefined;

        function handleKeyDown(event) {
            if (event.key === "Escape") {
                setMobileMenuOpen(false);
                mobileMenuButtonRef.current?.focus();
            }
        }

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [mobileMenuOpen]);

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

    return (
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex min-h-16 items-center justify-between gap-4 py-2">
                    <Link
                        to="/dashboard"
                        className="min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive"
                    >
                        <span className="block truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                            Gestión Avícola
                        </span>
                        <span className="hidden text-xs text-slate-500 sm:block">
                            Control de finca
                        </span>
                    </Link>

                    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                        <motion.button
                            ref={mobileMenuButtonRef}
                            type="button"
                            aria-controls={
                                mobileMenuOpen
                                    ? "primary-navigation"
                                    : undefined
                            }
                            aria-expanded={mobileMenuOpen}
                            aria-label={
                                mobileMenuOpen
                                    ? "Cerrar menú de navegación"
                                    : "Abrir menú de navegación"
                            }
                            onClick={() =>
                                setMobileMenuOpen((isOpen) => !isOpen)
                            }
                            whileTap={{ scale: 0.96 }}
                            transition={{ duration: 0.14, ease: "easeOut" }}
                            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive md:hidden"
                        >
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                fill="none"
                                className="size-4"
                            >
                                {mobileMenuOpen ? (
                                    <path
                                        d="m6 6 12 12M18 6 6 18"
                                        stroke="currentColor"
                                        strokeLinecap="round"
                                        strokeWidth="1.8"
                                    />
                                ) : (
                                    <path
                                        d="M4 7h16M4 12h16M4 17h16"
                                        stroke="currentColor"
                                        strokeLinecap="round"
                                        strokeWidth="1.8"
                                    />
                                )}
                            </svg>
                            Menú
                        </motion.button>
                        <span className="hidden size-9 place-items-center rounded-full bg-cream text-sm font-bold text-olive-dark sm:grid">
                            {user?.nombre?.slice(0, 1).toUpperCase() ?? "U"}
                        </span>
                        <span className="hidden text-right sm:block">
                            <span className="block max-w-40 truncate text-sm font-semibold text-slate-800">
                                {user?.nombre}
                            </span>
                            <span className="block text-xs text-slate-500">
                                {user?.rol === "ADMINISTRADOR"
                                    ? "Administrador"
                                    : "Operador"}
                            </span>
                        </span>
                        <motion.button
                            type="button"
                            onClick={handleLogout}
                            whileTap={{ scale: 0.97 }}
                            transition={{ duration: 0.14, ease: "easeOut" }}
                            className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-olive/40 hover:bg-cream hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive"
                        >
                            Salir
                        </motion.button>
                    </div>
                </div>

                <AnimatePresence initial={false}>
                    {mobileMenuOpen && (
                        <motion.nav
                            id="primary-navigation"
                            aria-label="Navegación principal móvil"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{
                                duration: shouldReduceMotion ? 0 : 0.2,
                                ease: [0.22, 1, 0.36, 1],
                            }}
                            className="grid grid-cols-2 gap-1 overflow-hidden pb-3 md:hidden"
                        >
                            <NavigationItems
                                user={user}
                                pathname={pathname}
                                onNavigate={() => setMobileMenuOpen(false)}
                            />
                        </motion.nav>
                    )}
                </AnimatePresence>
                <nav
                    aria-label="Navegación principal de escritorio"
                    className="hidden gap-1 pb-2 md:flex md:flex-wrap"
                >
                    <NavigationItems user={user} pathname={pathname} />
                </nav>

                {error && (
                    <p
                        role="alert"
                        className="pb-3 text-sm font-medium text-red-700"
                    >
                        No se pudo cerrar la sesión: {error}
                    </p>
                )}
            </div>
        </header>
    );
}
