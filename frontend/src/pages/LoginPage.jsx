import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useSession } from "../context/SessionContext.jsx";

export default function LoginPage() {
    const { setUser } = useSession();
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setError("");
        setSubmitting(true);
        try {
            const result = await api.login(
                form.get("email"),
                form.get("password"),
            );
            setUser(result.user);
            navigate("/dashboard", { replace: true });
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="mx-auto my-6 max-w-lg">
            <h1 className="text-2xl">Gestión Avícola</h1>
            <h2>Iniciar sesión</h2>
            <form className="my-4 grid gap-3" onSubmit={handleSubmit}>
                <label className="grid gap-1">
                    Correo
                    <input
                        className="border px-2 py-1"
                        name="email"
                        type="email"
                        autoComplete="username"
                        required
                    />
                </label>
                <label className="grid gap-1">
                    Contraseña
                    <input
                        className="border px-2 py-1"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        required
                    />
                </label>
                <button
                    className="w-fit border px-3 py-2"
                    disabled={submitting}
                >
                    {submitting ? "Ingresando..." : "Ingresar"}
                </button>
            </form>
            {error && (
                <p
                    className="my-3 border p-3"
                    role="alert"
                >
                    {error}
                </p>
            )}
        </main>
    );
}
