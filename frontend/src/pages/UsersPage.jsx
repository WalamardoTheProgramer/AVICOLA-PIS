import { useEffect, useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";
import MascotNote from "../components/MascotNote.jsx";
import PageLayout, {
    cardClassName,
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "../components/PageLayout.jsx";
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
                <PageLayout
                    eyebrow="Administración"
                    title="Usuarios"
                    description="La gestión de cuentas está restringida a administradores."
                >
                    <p
                        role="alert"
                        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                    >
                        Tu cuenta no tiene permisos para gestionar usuarios.
                    </p>
                </PageLayout>
            </>
        );
    }

    const activeCount = users.filter((item) => item.activo).length;

    return (
        <>
            <AppNavigation />
            <PageLayout
                eyebrow="Administración de finca"
                title="Usuarios"
                description="Crea cuentas para el equipo y administra su acceso a la finca."
            >
                {error && (
                    <p
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        {error}
                    </p>
                )}
                {success && (
                    <p
                        role="status"
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                    >
                        {success}
                    </p>
                )}

                <form
                    className={`${cardClassName} grid gap-4 p-5 sm:grid-cols-2 sm:p-6`}
                    onSubmit={handleSubmit}
                >
                    <div className="sm:col-span-2">
                        <h2 className="text-xl font-bold text-slate-900">
                            Crear trabajador
                        </h2>
                        <p className="mt-1 text-sm leading-6 text-slate-600">
                            Comparte la contraseña temporal de forma segura y
                            solicita que la cambie según el proceso de tu finca.
                        </p>
                    </div>
                    <label className={fieldLabelClassName}>
                        Nombre
                        <input
                            className={inputClassName}
                            name="nombre"
                            autoComplete="name"
                            value={form.nombre}
                            onChange={updateField}
                            maxLength="100"
                            required
                        />
                    </label>
                    <label className={fieldLabelClassName}>
                        Correo
                        <input
                            className={inputClassName}
                            name="email"
                            type="email"
                            autoComplete="email"
                            value={form.email}
                            onChange={updateField}
                            maxLength="254"
                            required
                        />
                    </label>
                    <label className={`${fieldLabelClassName} sm:col-span-2`}>
                        Contraseña temporal
                        <input
                            className={inputClassName}
                            name="password"
                            type="password"
                            autoComplete="new-password"
                            value={form.password}
                            onChange={updateField}
                            minLength="12"
                            maxLength="72"
                            required
                        />
                        <span className="font-normal text-slate-500">
                            Mínimo 12 caracteres y máximo 72 bytes.
                        </span>
                    </label>
                    <button
                        className={`${primaryButtonClassName} w-full sm:col-span-2 sm:w-fit`}
                        type="submit"
                        disabled={saving}
                    >
                        {saving ? "Guardando..." : "Crear trabajador"}
                    </button>
                </form>

                {loading && (
                    <p
                        role="status"
                        className={`${cardClassName} p-5 text-sm text-slate-600`}
                    >
                        Cargando usuarios...
                    </p>
                )}

                {!loading && !error && (
                    <section className="space-y-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900">
                                    Cuentas de la finca
                                </h2>
                                <p className="mt-1 text-sm text-slate-600">
                                    {activeCount} de {users.length} cuentas
                                    activas
                                </p>
                            </div>
                            <MascotNote message="Puedes desactivar una cuenta sin borrar su historial de trabajo." />
                        </div>
                        {users.length === 0 ? (
                            <div
                                className={`${cardClassName} p-8 text-center`}
                            >
                                <p className="font-semibold text-slate-900">
                                    No hay usuarios registrados.
                                </p>
                                <p className="mt-1 text-sm text-slate-600">
                                    Crea la primera cuenta para tu equipo con el
                                    formulario.
                                </p>
                            </div>
                        ) : (
                            <ul className="grid gap-3 sm:grid-cols-2">
                                {users.map((item) => (
                                    <li
                                        className={`${cardClassName} flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5`}
                                        key={item.usuario_id}
                                    >
                                        <div className="min-w-0">
                                            <h3 className="wrap-break-word font-bold text-slate-900">
                                                {item.nombre}
                                            </h3>
                                            <p className="mt-1 text-sm text-slate-600">
                                                {item.rol === "TRABAJADOR"
                                                    ? "Trabajador"
                                                    : item.rol}
                                            </p>
                                            <span
                                                className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                                                    item.activo
                                                        ? "bg-emerald-100 text-emerald-900"
                                                        : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                {item.activo
                                                    ? "Activa"
                                                    : "Inactiva"}
                                            </span>
                                        </div>
                                        {item.rol === "TRABAJADOR" && (
                                            <button
                                                className={secondaryButtonClassName}
                                                type="button"
                                                onClick={() =>
                                                    toggleActive(item)
                                                }
                                                disabled={saving}
                                                aria-label={`${
                                                    item.activo
                                                        ? "Desactivar"
                                                        : "Activar"
                                                } cuenta de ${item.nombre}`}
                                            >
                                                {item.activo
                                                    ? "Desactivar cuenta"
                                                    : "Activar cuenta"}
                                            </button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}
            </PageLayout>
        </>
    );
}
