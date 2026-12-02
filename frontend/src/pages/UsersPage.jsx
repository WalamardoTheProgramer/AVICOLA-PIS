import { useEffect, useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";

export default function UsersPage() {
    const { user } = useSession();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [form, setForm] = useState({
        nombre: "",
        email: "",
        password: "",
    });

    useEffect(() => {
        let active = true;

        api.users(user.finca_id)
            .then(({ data }) => {
                if (active) setUsers(data);
            })
            .catch((requestError) => {
                if (active) setError(requestError.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [user.finca_id]);

    function updateField(event) {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSuccess("");
        setSaving(true);

        try {
            const result = await api.createWorker(user.finca_id, form);
            setUsers((current) => [...current, result.data]);
            setForm({ nombre: "", email: "", password: "" });
            setSuccess("Trabajador creado correctamente.");
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    async function toggleActive(targetUser) {
        setError("");
        setSuccess("");
        setSaving(true);

        try {
            const active = !targetUser.activo;
            await api.setUserActive(
                user.finca_id,
                targetUser.usuario_id,
                active,
            );
            setUsers((current) =>
                current.map((item) =>
                    item.usuario_id === targetUser.usuario_id
                        ? { ...item, activo: active }
                        : item,
                ),
            );
            setSuccess(
                active ? "Trabajador activado." : "Trabajador desactivado.",
            );
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    if (user.rol !== "ADMINISTRADOR") {
        return (
            <>
                <AppNavigation />
                <main className="mx-auto my-6 max-w-5xl">
                    <h1 className="text-2xl">Usuarios</h1>
                    <p role="alert">
                        Solo un administrador puede gestionar usuarios.
                    </p>
                </main>
            </>
        );
    }

    return (
        <>
            <AppNavigation />
            <main className="mx-auto my-6 max-w-5xl">
                <h1 className="text-2xl">Usuarios de la finca</h1>
                <p>Desde aquí puedes crear trabajadores y activar sus cuentas.</p>

                <form className="my-4 grid max-w-lg gap-3" onSubmit={handleSubmit}>
                    <label className="grid gap-1">
                        Nombre
                        <input
                            className="border px-2 py-1"
                            name="nombre"
                            value={form.nombre}
                            onChange={updateField}
                            maxLength="100"
                            required
                        />
                    </label>
                    <label className="grid gap-1">
                        Correo
                        <input
                            className="border px-2 py-1"
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={updateField}
                            maxLength="254"
                            required
                        />
                    </label>
                    <label className="grid gap-1">
                        Contraseña temporal (mínimo 12 caracteres)
                        <input
                            className="border px-2 py-1"
                            name="password"
                            type="password"
                            value={form.password}
                            onChange={updateField}
                            minLength="12"
                            maxLength="72"
                            required
                        />
                    </label>
                    <button
                        className="w-fit border px-3 py-2"
                        type="submit"
                        disabled={saving}
                    >
                        Crear trabajador
                    </button>
                </form>

                {loading && <p role="status">Cargando usuarios...</p>}
                {error && <p role="alert">{error}</p>}
                {success && <p role="status">{success}</p>}

                {!loading && !error && (
                    <section className="my-6">
                        <h2 className="text-xl">Cuentas de la finca</h2>
                        {users.length === 0 ? (
                            <p>No hay usuarios registrados.</p>
                        ) : (
                            <ul>
                                {users.map((item) => (
                                    <li
                                        className="my-2 flex flex-wrap items-center gap-3 border-b py-2"
                                        key={item.usuario_id}
                                    >
                                        <span>
                                            {item.nombre} ({item.rol}) —{" "}
                                            {item.activo
                                                ? "Activo"
                                                : "Inactivo"}
                                        </span>
                                        {item.rol === "TRABAJADOR" && (
                                            <button
                                                className="border px-2 py-1"
                                                type="button"
                                                onClick={() =>
                                                    toggleActive(item)
                                                }
                                                disabled={saving}
                                            >
                                                {item.activo
                                                    ? "Desactivar"
                                                    : "Activar"}
                                            </button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}
            </main>
        </>
    );
}
