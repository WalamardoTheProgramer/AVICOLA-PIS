import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { api } from "../api.js";
import { useSession } from "../context/SessionContext.jsx";

export default function AppNavigation() {
    const { user, setUser } = useSession();
    const navigate = useNavigate();
    const [error, setError] = useState("");

    async function handleLogout() {
        setError("");
        try {
            await api.logout();
            setUser(null);
            navigate("/login", { replace: true });
        } catch (requestError) {
            setError(requestError.message);
        }
    }

    return (
        <header className="mx-auto max-w-5xl">
            <nav
                className="flex flex-wrap items-center gap-4 border-b p-3"
                aria-label="Navegación principal"
            >
                <Link to="/dashboard">
                    Dashboard
                </Link>
                <Link to="/lotes">
                    Lotes
                </Link>
                <Link to="/registro-diario">
                    Ingresar datos
                </Link>
                <Link to="/pesajes">
                    Pesajes
                </Link>
                <Link to="/eventos-sanitarios">
                    Eventos sanitarios
                </Link>
                <Link to="/indicadores">
                    Indicadores
                </Link>
                <Link to="/desviaciones">
                    Desviaciones
                </Link>
                <Link to="/planes-accion">
                    Planes de acción
                </Link>
                {user.rol === "ADMINISTRADOR" && (
                    <Link to="/usuarios">
                        Usuarios
                    </Link>
                )}
                <Link to="/asistente">
                    Asistente (demo)
                </Link>
                <span>
                    {user.nombre} ({user.rol})
                </span>
                <button
                    className="border px-2 py-1"
                    type="button"
                    onClick={handleLogout}
                >
                    Cerrar sesión
                </button>
            </nav>
            {error && (
                <p className="mt-3" role="alert">
                    {error}
                </p>
            )}
        </header>
    );
}
