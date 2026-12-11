import { formatDate } from "../utils/formatDate.js";
import {
    cardClassName,
    secondaryButtonClassName,
} from "./PageLayout.jsx";
import { Badge, EmptyState, SelectField } from "./UIPrimitives.jsx";

const priorityClasses = {
    BAJA: "bg-slate-100 text-slate-700",
    MEDIA: "bg-blue-100 text-blue-800",
    ALTA: "bg-amber-100 text-amber-900",
    CRITICA: "bg-red-100 text-red-900",
};

export default function ActionPlanList({
    plans,
    filteredPlans,
    statusFilter,
    setStatusFilter,
    overdueOnly,
    setOverdueOnly,
    statuses,
    statusLabels,
    priorityLabels,
    role,
    updatingPlanId,
    onEditPlan,
}) {
    return (
        <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                    Tareas de la finca
                </h2>
                <p className="text-sm text-slate-500">
                    {filteredPlans.length} de {plans.length}{" "}
                    {plans.length === 1 ? "plan" : "planes"}
                </p>
            </div>
            <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200 bg-white p-4">
                <SelectField
                    label="Estado"
                    className="min-w-48 flex-1"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                >
                    <option value="TODOS">Todos los estados</option>
                    {statuses.map((status) => (
                        <option key={status} value={status}>
                            {statusLabels[status]}
                        </option>
                    ))}
                </SelectField>
                <label className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700">
                    <input
                        type="checkbox"
                        checked={overdueOnly}
                        onChange={(event) =>
                            setOverdueOnly(event.target.checked)
                        }
                        className="size-4 accent-olive"
                    />
                    Solo vencidos
                </label>
            </div>
            {filteredPlans.length === 0 ? (
                <EmptyState
                    title="No hay planes para mostrar"
                    description="Ajusta los filtros para ver otras tareas."
                />
            ) : (
                <ul className="grid gap-4 lg:grid-cols-2">
                    {filteredPlans.map((plan) => {
                        const canUpdate =
                            role === "ADMINISTRADOR" ||
                            Number(plan.es_responsable) === 1;
                        const isUpdating =
                            String(updatingPlanId) === String(plan.plan_id);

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
                                    <Badge
                                        className={
                                            priorityClasses[plan.prioridad] ??
                                            priorityClasses.MEDIA
                                        }
                                    >
                                        {priorityLabels[plan.prioridad] ??
                                            "Media"}
                                    </Badge>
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
                                            {formatDate(plan.fecha_limite)}
                                        </dd>
                                    </div>
                                </dl>
                                <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                                    <span className="text-sm font-semibold text-slate-700">
                                        Estado
                                    </span>
                                    {canUpdate ? (
                                        <button
                                            type="button"
                                            className={`${secondaryButtonClassName} sm:max-w-52`}
                                            disabled={isUpdating}
                                            aria-label={
                                                isUpdating
                                                    ? "Actualizando estado del plan"
                                                    : `Cambiar estado del plan. Estado actual: ${statusLabels[plan.estado] ?? "Sin estado"}`
                                            }
                                            onClick={() => onEditPlan(plan)}
                                        >
                                            {isUpdating
                                                ? "Actualizando..."
                                                : statusLabels[plan.estado]}
                                            <span
                                                className="ml-2 text-xs"
                                                aria-hidden="true"
                                            >
                                                Cambiar
                                            </span>
                                        </button>
                                    ) : (
                                        <Badge>
                                            {statusLabels[plan.estado] ??
                                                plan.estado}
                                        </Badge>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
