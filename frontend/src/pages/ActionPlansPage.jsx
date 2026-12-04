import { useEffect, useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";
import MascotNote from "../components/MascotNote.jsx";
import PageLayout, {
    cardClassName,
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
} from "../components/PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import { localDateValue } from "../utils/localDateValue.js";

const STATUSES = ["PENDIENTE", "EN_PROGRESO", "COMPLETADO", "CANCELADO"];

const statusLabels = {
    PENDIENTE: "Pendiente",
    EN_PROGRESO: "En progreso",
    COMPLETADO: "Completado",
    CANCELADO: "Cancelado",
};

const priorityClasses = {
    BAJA: "bg-slate-100 text-slate-700",
    MEDIA: "bg-blue-100 text-blue-800",
    ALTA: "bg-amber-100 text-amber-900",
    CRITICA: "bg-red-100 text-red-900",
};

const priorityLabels = {
    BAJA: "Baja",
    MEDIA: "Media",
    ALTA: "Alta",
    CRITICA: "Crítica",
};

function emptyForm() {
    return {
        lote_id: "",
        responsable_usuario_id: "",
        titulo: "",
        descripcion: "",
        prioridad: "MEDIA",
        fecha_limite: localDateValue(),
    };
}

export default function ActionPlansPage() {
    const { user } = useSession();
    const [plans, setPlans] = useState([]);
    const [lots, setLots] = useState([]);
    const [responsibles, setResponsibles] = useState([]);
    const [form, setForm] = useState(emptyForm);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [updatingPlanId, setUpdatingPlanId] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        Promise.all([
            api.actionPlans(user.finca_id),
            api.lots(user.finca_id),
        ])
            .then(([planResult, lotResult]) => {
                if (!active) return;
                setPlans(planResult.data);
                setResponsibles(planResult.responsables);
                setLots(lotResult.data.filter((lot) => lot.estado === "ACTIVO"));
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

    async function handleCreate(event) {
        event.preventDefault();
        setError("");
        setSaving(true);
        try {
            const { data } = await api.createActionPlan(user.finca_id, {
                ...form,
                lote_id: Number(form.lote_id),
            });
            setPlans((currentPlans) => [data, ...currentPlans]);
            setForm(emptyForm());
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleStatusChange(plan, estado) {
        setError("");
        setUpdatingPlanId(plan.plan_id);
        try {
            await api.updateActionPlan(user.finca_id, plan.plan_id, estado);
            setPlans((currentPlans) =>
                currentPlans.map((currentPlan) =>
                    String(currentPlan.plan_id) === String(plan.plan_id)
                        ? { ...currentPlan, estado }
                        : currentPlan,
                ),
            );
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setUpdatingPlanId(null);
        }
    }

    return (
        <>
            <AppNavigation />
            <PageLayout
                eyebrow="Seguimiento"
                title="Planes de acción"
                description="Asigna tareas a tu equipo y consulta su avance en un solo lugar."
                aside={
                    <MascotNote message="Cada responsable puede actualizar el estado de sus tareas." />
                }
            >
                {error && (
                    <p
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        {error}
                    </p>
                )}
                {loading && (
                    <p
                        role="status"
                        className={`${cardClassName} p-5 text-sm text-slate-600`}
                    >
                        Cargando planes...
                    </p>
                )}
                {user.rol === "ADMINISTRADOR" && !loading && (
                    <form
                        className={`${cardClassName} grid gap-4 p-5 sm:grid-cols-2 sm:p-6`}
                        onSubmit={handleCreate}
                    >
                        <div className="sm:col-span-2">
                            <h2 className="text-xl font-bold text-slate-900">
                                Crear plan de acción
                            </h2>
                            <p className="mt-1 text-sm text-slate-600">
                                Define una tarea, su responsable y una fecha de
                                seguimiento.
                            </p>
                        </div>
                        <label className={fieldLabelClassName}>
                            Lote activo
                            <select
                                className={inputClassName}
                                required
                                value={form.lote_id}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        lote_id: event.target.value,
                                    })
                                }
                            >
                                <option value="">Selecciona un lote</option>
                                {lots.map((lot) => (
                                    <option
                                        key={lot.lote_id}
                                        value={lot.lote_id}
                                    >
                                        Lote {lot.lote_id}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className={fieldLabelClassName}>
                            Responsable
                            <select
                                className={inputClassName}
                                required
                                value={form.responsable_usuario_id}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        responsable_usuario_id:
                                            event.target.value,
                                    })
                                }
                            >
                                <option value="">Selecciona responsable</option>
                                {responsibles.map((responsible) => (
                                    <option
                                        key={responsible.usuario_id}
                                        value={responsible.usuario_id}
                                    >
                                        {responsible.nombre} ({responsible.rol})
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className={fieldLabelClassName}>
                            Título
                            <input
                                className={inputClassName}
                                maxLength="120"
                                required
                                value={form.titulo}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        titulo: event.target.value,
                                    })
                                }
                            />
                        </label>
                        <label className={fieldLabelClassName}>
                            Prioridad
                            <select
                                className={inputClassName}
                                value={form.prioridad}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        prioridad: event.target.value,
                                    })
                                }
                            >
                                {["BAJA", "MEDIA", "ALTA", "CRITICA"].map(
                                    (priority) => (
                                        <option key={priority} value={priority}>
                                            {priorityLabels[priority]}
                                        </option>
                                    ),
                                )}
                            </select>
                        </label>
                        <label className={fieldLabelClassName}>
                            Fecha límite
                            <input
                                className={inputClassName}
                                type="date"
                                required
                                value={form.fecha_limite}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        fecha_limite: event.target.value,
                                    })
                                }
                            />
                        </label>
                        <label
                            className={`${fieldLabelClassName} sm:col-span-2`}
                        >
                            Descripción / acciones
                            <textarea
                                className={`${inputClassName} min-h-28 resize-y`}
                                maxLength="5000"
                                required
                                rows="3"
                                value={form.descripcion}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        descripcion: event.target.value,
                                    })
                                }
                            />
                        </label>
                        <button
                            className={`${primaryButtonClassName} w-full sm:col-span-2 sm:w-fit`}
                            type="submit"
                            disabled={saving || !lots.length || !responsibles.length}
                        >
                            {saving ? "Guardando..." : "Crear plan"}
                        </button>
                        {(!lots.length || !responsibles.length) && (
                            <p className="rounded-xl bg-cream px-4 py-3 text-sm text-slate-700 sm:col-span-2">
                                Para asignar un plan se necesita al menos un
                                lote activo y un usuario activo en la finca.
                            </p>
                        )}
                    </form>
                )}

                {!loading && !error && plans.length === 0 && (
                    <section
                        className={`${cardClassName} p-8 text-center`}
                    >
                        <h2 className="text-lg font-bold text-slate-900">
                            Aún no hay planes de acción
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                            {user.rol === "ADMINISTRADOR"
                                ? "Crea el primer plan para organizar el seguimiento de la finca."
                                : "Cuando te asignen una tarea, aparecerá aquí."}
                        </p>
                    </section>
                )}
                {!loading && plans.length > 0 && (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-lg font-bold text-slate-900">
                                Tareas de la finca
                            </h2>
                            <p className="text-sm text-slate-500">
                                {plans.length}{" "}
                                {plans.length === 1 ? "plan" : "planes"}
                            </p>
                        </div>
                        <ul className="grid gap-4 lg:grid-cols-2">
                            {plans.map((plan) => {
                                const canUpdate =
                                    user.rol === "ADMINISTRADOR" ||
                                    Number(plan.es_responsable) === 1;
                                const isUpdating =
                                    String(updatingPlanId) ===
                                    String(plan.plan_id);

                                return (
                                    <li
                                        className={`${cardClassName} flex flex-col p-5 sm:p-6`}
                                        key={`${plan.finca_id}-${plan.plan_id}`}
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                    Lote {plan.lote_id}
                                                </p>
                                                <h3 className="mt-1 wrap-break-word text-lg font-bold text-slate-900">
                                                    {plan.titulo}
                                                </h3>
                                            </div>
                                            <span
                                                className={`rounded-full px-3 py-1 text-xs font-bold ${
                                                    priorityClasses[
                                                        plan.prioridad
                                                    ] ?? priorityClasses.MEDIA
                                                }`}
                                            >
                                                {priorityLabels[
                                                    plan.prioridad
                                                ] ?? "Media"}
                                            </span>
                                        </div>
                                        <p className="mt-3 whitespace-pre-line wrap-break-word text-sm leading-6 text-slate-600">
                                            {plan.descripcion}
                                        </p>
                                        <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                                            <div>
                                                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                    Responsable
                                                </dt>
                                                <dd className="mt-1 text-sm font-medium text-slate-800">
                                                    {plan.responsable_nombre}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                    Fecha límite
                                                </dt>
                                                <dd className="mt-1 text-sm font-medium text-slate-800">
                                                    {plan.fecha_limite}
                                                </dd>
                                            </div>
                                        </dl>
                                        <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                                            <span className="text-sm font-semibold text-slate-700">
                                                Estado
                                            </span>
                                            {canUpdate ? (
                                                <select
                                                    aria-label={`Estado del plan ${plan.titulo}`}
                                                    className={`${inputClassName} sm:max-w-52`}
                                                    disabled={isUpdating}
                                                    value={plan.estado}
                                                    onChange={(event) =>
                                                        handleStatusChange(
                                                            plan,
                                                            event.target.value,
                                                        )
                                                    }
                                                >
                                                    {STATUSES.map((status) => (
                                                        <option
                                                            key={status}
                                                            value={status}
                                                        >
                                                            {statusLabels[
                                                                status
                                                            ]}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">
                                                    {statusLabels[
                                                        plan.estado
                                                    ] ?? plan.estado}
                                                </span>
                                            )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </>
                )}
            </PageLayout>
        </>
    );
}
