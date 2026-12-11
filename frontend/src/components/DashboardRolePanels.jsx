import { Link } from "react-router-dom";
import { Alert, Badge, EmptyState } from "./UIPrimitives.jsx";
import { formatDate } from "../utils/formatDate.js";

function lotLink(path, lotId) {
    return { pathname: path, search: `?lote=${encodeURIComponent(lotId)}` };
}

export function WorkerHomePanel({
    pendingLots,
    assignedPlans,
    loading,
    error,
}) {
    if (loading) {
        return (
            <div className="grid gap-5 lg:grid-cols-2" role="status">
                <div className="h-52 animate-pulse rounded-2xl bg-slate-200" />
                <div className="h-52 animate-pulse rounded-2xl bg-slate-200" />
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {error && <Alert tone="error">{error}</Alert>}
            <div className="grid gap-5 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">
                                Registros pendientes de hoy
                            </h2>
                            <p className="mt-1 text-sm text-slate-600">
                                Lotes activos que aún no tienen carga diaria.
                            </p>
                        </div>
                        <Badge tone={pendingLots.length ? "warning" : "success"}>
                            {pendingLots.length}
                        </Badge>
                    </div>
                    {pendingLots.length ? (
                        <ul className="mt-4 divide-y divide-slate-100">
                            {pendingLots.map((lot) => (
                                <li
                                    key={lot.lote_id}
                                    className="flex items-center justify-between gap-3 py-3"
                                >
                                    <span className="font-semibold text-slate-800">
                                        Lote {lot.lote_id} · Galpón{" "}
                                        {lot.galpon_id}
                                    </span>
                                    <Link
                                        className="font-bold text-olive-dark underline underline-offset-4"
                                        to={lotLink(
                                            "/registro-diario",
                                            lot.lote_id,
                                        )}
                                    >
                                        Registrar
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState
                            className="mt-4"
                            title="Todo al día"
                            description="No hay registros diarios pendientes en tus lotes activos."
                        />
                    )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">
                                Tareas asignadas
                            </h2>
                            <p className="mt-1 text-sm text-slate-600">
                                Planes pendientes o en progreso a tu cargo.
                            </p>
                        </div>
                        <Badge>{assignedPlans.length}</Badge>
                    </div>
                    {assignedPlans.length ? (
                        <ul className="mt-4 divide-y divide-slate-100">
                            {assignedPlans.slice(0, 5).map((plan) => (
                                <li key={plan.plan_id} className="py-3">
                                    <p className="font-semibold text-slate-900">
                                        {plan.titulo}
                                    </p>
                                    <p className="mt-1 text-sm text-slate-600">
                                        Lote {plan.lote_id} · vence{" "}
                                        {formatDate(plan.fecha_limite)}
                                    </p>
                                    <Badge
                                        className="mt-2"
                                        tone={
                                            plan.estado === "EN_PROGRESO"
                                                ? "warning"
                                                : "neutral"
                                        }
                                    >
                                        {plan.estado === "EN_PROGRESO"
                                            ? "En progreso"
                                            : "Pendiente"}
                                    </Badge>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState
                            className="mt-4"
                            title="No tienes tareas asignadas"
                            description="Cuando te asignen un plan, aparecerá aquí."
                        />
                    )}
                </section>
            </div>
            <Link
                to="/planes-accion"
                className="inline-flex min-h-11 items-center rounded-xl px-4 font-semibold text-olive-dark underline underline-offset-4"
            >
                Ver todos los planes de acción
            </Link>
        </div>
    );
}

export function AdminAlertsPanel({ alerts, loading, error }) {
    if (loading) {
        return (
            <div className="h-32 animate-pulse rounded-2xl bg-slate-200" role="status" />
        );
    }

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-bold text-slate-900">
                        Alertas de producción
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Desviaciones registradas frente a las metas por lote.
                    </p>
                </div>
                <Badge tone={alerts.length ? "warning" : "success"}>
                    {alerts.length}
                </Badge>
            </div>
            {error ? (
                <Alert tone="error" className="mt-4">
                    No se pudieron cargar las alertas: {error}
                </Alert>
            ) : alerts.length ? (
                <ul className="mt-4 divide-y divide-slate-100">
                    {alerts.slice(0, 5).map((alert) => (
                        <li
                            key={`${alert.lote_id}-${alert.indicador}`}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                            <div>
                                <p className="font-semibold text-slate-900">
                                    Lote {alert.lote_id} · {alert.nombre}
                                </p>
                                <p className="mt-1 text-sm text-slate-600">
                                    Desviación {alert.desviacion_pct}%
                                </p>
                            </div>
                            <div className="flex items-center gap-3">
                                <Badge
                                    tone={
                                        alert.nivel_alerta === "CRITICA"
                                            ? "danger"
                                            : "warning"
                                    }
                                >
                                    {alert.nivel_alerta === "CRITICA"
                                        ? "Crítica"
                                        : "Preventiva"}
                                </Badge>
                                <Link
                                    className="font-semibold text-olive-dark underline underline-offset-4"
                                    to={lotLink("/indicadores", alert.lote_id)}
                                >
                                    Revisar
                                </Link>
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                    No hay desviaciones preventivas o críticas registradas.
                </p>
            )}
        </section>
    );
}
