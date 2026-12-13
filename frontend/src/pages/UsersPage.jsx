import { useEffect, useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";
import FormDialog from "../components/FormDialog.jsx";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "../components/LoadingSkeleton.jsx";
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
    const [usersLoaded, setUsersLoaded] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [retryKey, setRetryKey] = useState(0);
    const [saving, setSaving] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [form, setForm] = useState({
        nombre: "",
        email: "",
        password: "",
    });

    useEffect(() => {
        let active = true;
        setLoading(true);
        setLoadError("");

        api.users(user.finca_id)
            .then(({ data }) => {
                if (active) {
                    setUsers(data);
                    setUsersLoaded(true);
                }
            })
            .catch((requestError) => {
                if (active) setLoadError(requestError.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [retryKey, user.finca_id]);

    function updateField(event) {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSuccess("");
        const passwordLength = [...form.password].length;
        const passwordBytes = new TextEncoder().encode(form.password).length;
        if (passwordLength < 12 || passwordBytes > 72) {
            setError(
                "La contraseña debe tener al menos 12 caracteres y no superar 72 bytes.",
            );
            return;
        }
        setSaving(true);

        try {
            const result = await api.createWorker(user.finca_id, form);
            setUsers((current) => [...current, result.data]);
            setForm({ nombre: "", email: "", password: "" });
            setSuccess("Trabajador creado correctamente.");
            setCreateDialogOpen(false);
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
                    String(item.usuario_id) === String(targetUser.usuario_id)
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
                description="Consulta las cuentas de la finca y administra el acceso de tu equipo."
            >
                {error && !createDialogOpen && (
                    <p
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        {error}
                    </p>
                )}
                {loadError && (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        <span>
                            No se pudieron cargar los usuarios: {loadError}
                        </span>
                        <RetryButton
                            onClick={() =>
                                setRetryKey((current) => current + 1)
                            }
                        />
                    </div>
                )}
                {success && (
                    <p
                        role="status"
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                    >
                        {success}
                    </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-slate-600">
                        Consulta las cuentas de la finca y controla su acceso.
                    </p>
                    <button
                        type="button"
                        className={primaryButtonClassName}
                        onClick={() => {
                            setError("");
                            setCreateDialogOpen(true);
                        }}
                    >
                        Crear trabajador
                    </button>
                </div>

                <FormDialog
                    open={createDialogOpen}
                    hasUnsavedChanges={
                        Boolean(form.nombre || form.email || form.password) &&
                        !saving
                    }
                    onClose={() => {
                        if (!saving) {
                            setForm((current) => ({
                                ...current,
                                password: "",
                            }));
                            setCreateDialogOpen(false);
                        }
                    }}
                    title="Crear trabajador"
                    description="Agrega a una persona del equipo. Comparte su contraseña temporal de forma segura."
                >
                    <form
                        className="grid gap-4 sm:grid-cols-2"
                        onSubmit={handleSubmit}
                    >
                        {error && (
                            <p
                                role="alert"
                                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:col-span-2"
                            >
                                No se pudo crear el usuario: {error}
                            </p>
                        )}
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
                        <label
                            className={`${fieldLabelClassName} sm:col-span-2`}
                        >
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
                        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:col-span-2 sm:flex-row sm:justify-end">
                            <button
                                className={secondaryButtonClassName}
                                type="button"
                                data-dialog-close
                                onClick={() => {
                                    setForm((current) => ({
                                        ...current,
                                        password: "",
                                    }));
                                    setCreateDialogOpen(false);
                                }}
                                disabled={saving}
                            >
                                Cancelar
                            </button>
                            <button
                                className={primaryButtonClassName}
                                type="submit"
                                disabled={saving}
                            >
                                {saving ? "Guardando..." : "Crear trabajador"}
                            </button>
                        </div>
                    </form>
                </FormDialog>

                {loading && (
                    <SkeletonStatus
                        label="Cargando tarjetas de usuarios"
                        className="grid gap-3 sm:grid-cols-2"
                    >
                        {[0, 1, 2, 3].map((item) => (
                            <article
                                key={item}
                                className={`${cardClassName} flex items-center justify-between gap-4 p-4 sm:p-5`}
                            >
                                <div className="min-w-0 flex-1">
                                    <SkeletonBlock className="h-5 w-36" />
                                    <SkeletonBlock className="mt-2 h-4 w-48" />
                                    <SkeletonBlock className="mt-3 h-6 w-20" />
                                </div>
                                <SkeletonBlock className="h-11 w-32 shrink-0" />
                            </article>
                        ))}
                    </SkeletonStatus>
                )}

                {!loading && (users.length > 0 || usersLoaded) && (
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
                            <div className={`${cardClassName} p-8 text-center`}>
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
                                            <p className="mt-1 break-all text-sm text-slate-600">
                                                {item.email}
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
                                                className={
                                                    secondaryButtonClassName
                                                }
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
