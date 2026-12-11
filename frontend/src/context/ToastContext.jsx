import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Alert } from "../components/UIPrimitives.jsx";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
    const location = useLocation();
    const [toast, setToast] = useState(null);
    const timeoutRef = useRef(null);

    const clearToast = useCallback(() => {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
        setToast(null);
    }, []);

    const showToast = useCallback(
        (message, tone = "success") => {
            window.clearTimeout(timeoutRef.current);
            setToast({ message, tone });
            timeoutRef.current = window.setTimeout(clearToast, 4500);
        },
        [clearToast],
    );

    useEffect(() => {
        clearToast();
    }, [clearToast, location.pathname]);

    useEffect(
        () => () => window.clearTimeout(timeoutRef.current),
        [],
    );

    return (
        <ToastContext.Provider value={{ showToast, clearToast }}>
            {children}
            <div
                className="pointer-events-none fixed inset-x-4 top-4 z-[100] mx-auto max-w-lg"
                aria-live="polite"
                aria-atomic="true"
            >
                {toast && (
                    <Alert tone={toast.tone} className="pointer-events-auto shadow-lg">
                        {toast.message}
                    </Alert>
                )}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error("useToast debe usarse dentro de ToastProvider.");
    }
    return context;
}
