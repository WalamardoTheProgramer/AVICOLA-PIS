import { useEffect } from "react";
import {
    Navigate,
    Route,
    Routes,
    useLocation,
    useNavigationType,
} from "react-router-dom";
import {
    AnimatePresence,
    motion,
    MotionConfig,
} from "motion/react";
import { ReactLenis, useLenis } from "lenis/react";
import ArchitecturalBackdrop from "./components/ArchitecturalBackdrop.jsx";
import AssistantChatWidget from "./components/AssistantChatWidget.jsx";
import CustomCursor from "./components/CustomCursor.jsx";
import ActionPlansPage from "./pages/ActionPlansPage.jsx";
import AssistantPage from "./pages/AssistantPage.jsx";
import DailyRecordPage from "./pages/DailyRecordPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import DeviationsPage from "./pages/DeviationsPage.jsx";
import EventsPage from "./pages/EventsPage.jsx";
import IndicatorsPage from "./pages/IndicatorsPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import LotsPage from "./pages/LotsPage.jsx";
import UsersPage from "./pages/UsersPage.jsx";
import WeighingsPage from "./pages/WeighingsPage.jsx";
import { SessionProvider, useSession } from "./context/SessionContext.jsx";
import { JarvisProvider } from "./context/JarvisContext.jsx";

function AppRoutes() {
    const { user } = useSession();
    const location = useLocation();
    const navigationType = useNavigationType();
    const lenis = useLenis();

    useEffect(() => {
        if (navigationType === "POP" || !lenis) return;

        lenis.scrollTo(0);
    }, [location.pathname, navigationType, lenis]);

    return (
        <div className="relative min-h-screen bg-plaster text-ink">
            <ArchitecturalBackdrop />
            <CustomCursor />
            <div className="relative z-10">
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={location.pathname}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{
                            duration: 0.3,
                            ease: [0.22, 1, 0.36, 1],
                        }}
                    >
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
                            path="/asistente"
                            element={
                                user ? (
                                    <AssistantPage />
                                ) : (
                                    <Navigate to="/login" replace />
                                )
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
                                user ? <LotsPage /> : <Navigate to="/login" replace />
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
                                user ? <EventsPage /> : <Navigate to="/login" replace />
                            }
                        />
                        <Route
                            path="/indicadores"
                            element={
                                user ? (
                                    <IndicatorsPage />
                                ) : (
                                    <Navigate to="/login" replace />
                                )
                            }
                        />
                        <Route
                            path="/desviaciones"
                            element={
                                user ? (
                                    <DeviationsPage />
                                ) : (
                                    <Navigate to="/login" replace />
                                )
                            }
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
                            element={
                                <Navigate to={user ? "/dashboard" : "/login"} replace />
                            }
                        />
                    </Routes>
                    </motion.div>
                </AnimatePresence>
            </div>
            {user && location.pathname !== "/asistente" && (
                <AssistantChatWidget />
            )}
        </div>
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
                <JarvisProvider>
                    <AppRoutes />
                </JarvisProvider>
            </SessionProvider>
        </MotionConfig>
    );
}
