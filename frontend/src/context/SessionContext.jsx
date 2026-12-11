import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";
import { useNavigate } from "react-router-dom";
import {
    ApiError,
    api,
    NetworkError,
    registerSessionExpiredHandler,
    SessionExpiredError,
} from "../api.js";

const SessionContext = createContext(null);

export function useSession() {
    return useContext(SessionContext);
}

export function SessionProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [sessionError, setSessionError] = useState("");
    const [retryCount, setRetryCount] = useState(0);
    const navigate = useNavigate();

    useEffect(() => {
        const controller = new AbortController();
        let active = true;
        const unregisterSessionExpiredHandler = registerSessionExpiredHandler(
            () => {
                setUser(null);
                setSessionError("");
                navigate("/login", { replace: true });
            },
        );

        setLoading(true);
        setSessionError("");
        api.currentUser({ signal: controller.signal })
            .then(({ user: currentUser }) => {
                if (active) setUser(currentUser);
            })
            .catch((error) => {
                if (!active || error?.name === "AbortError") return;
                setUser(null);
                if (error instanceof SessionExpiredError) return;
                if (error instanceof NetworkError) {
                    setSessionError(
                        "No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.",
                    );
                } else if (error instanceof ApiError && error.status >= 500) {
                    setSessionError(
                        "El servicio no está disponible temporalmente. Inténtalo de nuevo en unos momentos.",
                    );
                } else {
                    setSessionError(
                        "No se pudo verificar la sesión. Inténtalo de nuevo.",
                    );
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
            controller.abort();
            unregisterSessionExpiredHandler();
        };
    }, [navigate, retryCount]);

    const session = useMemo(() => ({ user, setUser }), [user]);
    if (loading) {
        return (
            <p className="p-4" role="status">
                Comprobando sesión...
            </p>
        );
    }
    if (sessionError) {
        return (
            <main className="grid min-h-screen place-items-center bg-cream/25 px-4 py-8">
                <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                    <h1 className="text-xl font-bold text-slate-900">
                        No se pudo comprobar tu sesión
                    </h1>
                    <p
                        role="alert"
                        className="mt-3 text-sm leading-6 text-slate-600"
                    >
                        {sessionError}
                    </p>
                    <button
                        type="button"
                        className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-olive px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2"
                        onClick={() => setRetryCount((current) => current + 1)}
                    >
                        Reintentar
                    </button>
                </section>
            </main>
        );
    }

    return (
        <SessionContext.Provider value={session}>
            {children}
        </SessionContext.Provider>
    );
}
