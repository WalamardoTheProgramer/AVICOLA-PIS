import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api.js";

const SessionContext = createContext(null);

export function useSession() {
    return useContext(SessionContext);
}

export function SessionProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.currentUser()
            .then(({ user: currentUser }) => setUser(currentUser))
            .catch(() => setUser(null))
            .finally(() => setLoading(false));
    }, []);

    const session = useMemo(() => ({ user, setUser }), [user]);
    if (loading) {
        return (
            <p className="p-4" role="status">
                Comprobando sesión...
            </p>
        );
    }

    return (
        <SessionContext.Provider value={session}>
            {children}
        </SessionContext.Provider>
    );
}
