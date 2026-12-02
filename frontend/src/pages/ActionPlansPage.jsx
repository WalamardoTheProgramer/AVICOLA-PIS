import { useEffect, useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import { localDateValue } from "../utils/localDateValue.js";

const STATUSES = ["PENDIENTE", "EN_PROGRESO", "COMPLETADO", "CANCELADO"];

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
            <main className="mx-auto my-6 max-w-5xl">
                <h1 className="text-2xl">Planes de acción</h1>
                <p>
                    Asigna tareas de seguimiento a usuarios de tu finca y
                    actualiza su estado.
                </p>
                {error && <p role="alert">{error}</p>}
                {loading && <p role="status">Cargando planes...</p>}

                {user.rol === "ADMINISTRADOR" && !loading && (
                    <form
                        className="my-6 grid gap-3 border p-4 sm:grid-cols-2"
                        onSubmit={handleCreate}
                    >
                        <h2 className="text-xl sm:col-span-2">
                            Crear plan de acción
                        </h2>
                        <label>
                            Lote activo
                            <select
                                className="block w-full border p-2"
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
                        <label>
                            Responsable
                            <select
                                className="block w-full border p-2"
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
                        <label>
                            Título
                            <input
                                className="block w-full border p-2"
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
                        <label>
                            Prioridad
                            <select
                                className="block w-full border p-2"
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
                                            {priority}
                                        </option>
                                    ),
                                )}
                            </select>
                        </label>
                        <label>
                            Fecha límite
                            <input
                                className="block w-full border p-2"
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
                        <label className="sm:col-span-2">
                            Descripción / acciones
                            <textarea
                                className="block w-full border p-2"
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
                            className="border px-3 py-2 sm:col-span-2"
                            type="submit"
                            disabled={saving || !lots.length || !responsibles.length}
                        >
                            {saving ? "Guardando..." : "Crear plan"}
                        </button>
                        {(!lots.length || !responsibles.length) && (
                            <p className="sm:col-span-2">
                                Se necesita un lote activo y al menos un usuario
                                activo para asignar el plan.
                            </p>
                        )}
                    </form>
                )}

                {!loading && plans.length === 0 && (
                    <p>No hay planes de acción registrados.</p>
                )}
                {!loading && plans.length > 0 && (
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                            <thead>
                                <tr>
                                    <th className="border p-2">Plan</th>
                                    <th className="border p-2">Lote</th>
                                    <th className="border p-2">Responsable</th>
                                    <th className="border p-2">Prioridad</th>
                                    <th className="border p-2">Fecha límite</th>
                                    <th className="border p-2">Estado</th>
                                </tr>
                            </thead>
                            <tbody>
                                {plans.map((plan) => (
                                    <tr key={`${plan.finca_id}-${plan.plan_id}`}>
                                        <td className="border p-2">
                                            <strong>{plan.titulo}</strong>
                                            <p>{plan.descripcion}</p>
                                        </td>
                                        <td className="border p-2">
                                            {plan.lote_id}
                                        </td>
                                        <td className="border p-2">
                                            {plan.responsable_nombre}
                                        </td>
                                        <td className="border p-2">
                                            {plan.prioridad}
                                        </td>
                                        <td className="border p-2">
                                            {plan.fecha_limite}
                                        </td>
                                        <td className="border p-2">
                                            {user.rol === "ADMINISTRADOR" ||
                                            Number(plan.es_responsable) === 1 ? (
                                                <select
                                                    aria-label={`Estado del plan ${plan.titulo}`}
                                                    disabled={
                                                        updatingPlanId ===
                                                        plan.plan_id
                                                    }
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
                                                            {status}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                plan.estado
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </main>
        </>
    );
}
