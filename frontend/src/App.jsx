import { Navigate, Route, Routes } from "react-router-dom";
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
import {
    SessionProvider,
    useSession,
} from "./context/SessionContext.jsx";

function AppRoutes() {
    const { user } = useSession();

    return (
        <div className="min-h-screen p-4">
            <Routes>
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
        </div>
    );
}

export default function App() {
    return (
        <SessionProvider>
            <AppRoutes />
        </SessionProvider>
    );
}
