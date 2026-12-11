import { lazy, Suspense, useEffect } from "react";
import {
    Navigate,
    Route,
    Routes,
    useLocation,
    useNavigationType,
} from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { ReactLenis, useLenis } from "lenis/react";
import AssistantChatWidget from "./components/AssistantChatWidget.jsx";
import { SkeletonBlock } from "./components/LoadingSkeleton.jsx";
import { SessionProvider, useSession } from "./context/SessionContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";

const ActionPlansPage = lazy(() => import("./pages/ActionPlansPage.jsx"));
const AdministrationPage = lazy(() => import("./pages/AdministrationPage.jsx"));
const DailyRecordPage = lazy(() => import("./pages/DailyRecordPage.jsx"));
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const EventsPage = lazy(() => import("./pages/EventsPage.jsx"));
const ProductionInsightsPage = lazy(
    () => import("./pages/ProductionInsightsPage.jsx"),
);
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const LotsPage = lazy(() => import("./pages/LotsPage.jsx"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage.jsx"));
const UsersPage = lazy(() => import("./pages/UsersPage.jsx"));
const WeighingsPage = lazy(() => import("./pages/WeighingsPage.jsx"));

const routeTitles = {
    "/dashboard": "Inicio",
    "/registro-diario": "Registro diario",
    "/lotes": "Lotes",
    "/usuarios": "Usuarios",
    "/administracion": "Administración",
    "/pesajes": "Pesajes semanales",
    "/eventos-sanitarios": "Eventos sanitarios",
    "/indicadores": "Indicadores",
    "/planes-accion": "Planes de acción",
    "/login": "Iniciar sesión",
};

function RouteLoadingFallback() {
    return (
        <main
            role="status"
            aria-label="Cargando vista"
            className="grid min-h-[50vh] place-items-center bg-cream/25 px-4 py-8"
        >
            <section className="w-full max-w-7xl space-y-5">
                <SkeletonBlock className="h-10 w-64" />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[0, 1, 2].map((item) => (
                        <SkeletonBlock
                            key={item}
                            className="h-36 w-full rounded-2xl"
                        />
                    ))}
                </div>
            </section>
        </main>
    );
}

function AppRoutes() {
    const { user } = useSession();
    const location = useLocation();
    const navigationType = useNavigationType();
    const lenis = useLenis();

    useEffect(() => {
        const title = routeTitles[location.pathname] ?? "Página no encontrada";
        document.title = `${title} | Gestión Avícola`;
    }, [location.pathname]);

    useEffect(() => {
        if (navigationType === "POP" || !lenis) return;

        lenis.scrollTo(0);
    }, [location.pathname, navigationType, lenis]);

    return (
        <ToastProvider>
        <div>
            <AnimatePresence mode="wait" initial={false}>
                <motion.div
                    key={location.pathname}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{
                        duration: 0.2,
                        ease: [0.22, 1, 0.36, 1],
                    }}
                >
                    <Suspense fallback={<RouteLoadingFallback />}>
                        <Routes location={location}>
                            <Route
                                path="/login"
                                element={
                                    user ? (
                                        <Navigate to="/dashboard" replace />
                                    ) : (
                                        <LoginPage />
                                    )
                                }
                            />
                            <Route
                                path="/"
                                element={
                                    <Navigate
                                        to={user ? "/dashboard" : "/login"}
                                        replace
                                    />
                                }
                            />
                            <Route
                                path="/dashboard"
                                element={
                                    user ? (
                                        <DashboardPage />
                                    ) : (
                                        <Navigate to="/login" replace />
                                    )
                                }
                            />
                            <Route
                                path="/registros"
                                element={
                                    <Navigate to="/registro-diario" replace />
                                }
                            />
                            <Route
                                path="/registro-diario"
                                element={
                                    user ? (
                                        <DailyRecordPage />
                                    ) : (
                                        <Navigate to="/login" replace />
                                    )
                                }
                            />
                            <Route
                                path="/lotes"
                                element={
                                    user ? (
                                        <LotsPage />
                                    ) : (
                                        <Navigate to="/login" replace />
                                    )
                                }
                            />
                            <Route
                                path="/usuarios"
                                element={
                                    user?.rol === "ADMINISTRADOR" ? (
                                        <UsersPage />
                                    ) : (
                                        <Navigate to="/dashboard" replace />
                                    )
                                }
                            />
                            <Route
                                path="/administracion"
                                element={
                                    user?.rol === "ADMINISTRADOR" ? (
                                        <AdministrationPage />
                                    ) : (
                                        <Navigate to="/dashboard" replace />
                                    )
                                }
                            />
                            <Route
                                path="/pesajes"
                                element={
                                    user ? (
                                        <WeighingsPage />
                                    ) : (
                                        <Navigate to="/login" replace />
                                    )
                                }
                            />
                            <Route
                                path="/eventos-sanitarios"
                                element={
                                    user ? (
                                        <EventsPage />
                                    ) : (
                                        <Navigate to="/login" replace />
                                    )
                                }
                            />
                            <Route
                                path="/indicadores"
                                element={
                                    user ? (
                                        <ProductionInsightsPage />
                                    ) : (
                                        <Navigate to="/login" replace />
                                    )
                                }
                            />
                            <Route
                                path="/desviaciones"
                                element={<Navigate to="/indicadores" replace />}
                            />
                            <Route
                                path="/planes-accion"
                                element={
                                    user ? (
                                        <ActionPlansPage />
                                    ) : (
                                        <Navigate to="/login" replace />
                                    )
                                }
                            />
                            <Route
                                path="*"
                                element={<NotFoundPage />}
                            />
                        </Routes>
                    </Suspense>
                </motion.div>
            </AnimatePresence>
            {user && <AssistantChatWidget />}
        </div>
        </ToastProvider>
    );
}

export default function App() {
    return (
        <MotionConfig reducedMotion="user">
            <ReactLenis
                root
                options={{
                    autoRaf: true,
                    smoothWheel: true,
                    wheelMultiplier: 0.9,
                    anchors: true,
                    respectReducedMotion: true,
                }}
            />
            <SessionProvider>
                <AppRoutes />
            </SessionProvider>
        </MotionConfig>
    );
}
