import { formatDate } from "../utils/formatDate.js";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "./LoadingSkeleton.jsx";
import {
    cardClassName,
    secondaryButtonClassName,
} from "./PageLayout.jsx";
import { Alert, EmptyState } from "./UIPrimitives.jsx";

const eventTypeLabels = {
    VACUNA: "Vacuna",
    TRATAMIENTO: "Tratamiento",
    VITAMINAS: "Vitaminas",
    FALLA_OPERATIVA: "Falla operativa",
};

export default function OperationalRecordHistory({
    isWeighing,
    records,
    loading,
    error,
    actionError,
    onRetry,
    onEdit,
    onCancel,
    cancelingRecordId,
}) {
    function getRecordId(record) {
        return String(
            isWeighing ? record.pesaje_id : record.evento_id,
        );
    }

    return (
        <section
            className={`${cardClassName} p-5 sm:p-6`}
            aria-labelledby="operational-history"
        >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h2
                        id="operational-history"
                        className="text-xl font-bold text-slate-900"
                    >
                        Historial del lote
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                        {isWeighing
                            ? "Pesajes más recientes"
                            : "Eventos más recientes"}
                    </p>
                </div>
            </div>
            {actionError && (
                <Alert tone="error" className="mt-5">
                    No se pudo anular el registro: {actionError}
                </Alert>
            )}
            {loading ? (
                <SkeletonStatus
                    label="Cargando historial del lote"
                    className="mt-5 space-y-3"
                >
                    {[0, 1, 2].map((item) => (
                        <article
                            key={item}
                            className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                        >
                            <SkeletonBlock className="h-3 w-28" />
                            <SkeletonBlock className="mt-3 h-5 w-36" />
                            <SkeletonBlock className="mt-2 h-4 w-3/4" />
                        </article>
                    ))}
                </SkeletonStatus>
            ) : error ? (
                <div
                    role="alert"
                    className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                    <span>No se pudo cargar el historial: {error}</span>
                    <RetryButton onClick={onRetry} />
                </div>
            ) : records.length === 0 ? (
                <EmptyState
                    className="mt-5"
                    title="No hay registros para este lote"
                    description="Los registros aparecerán aquí al guardarlos."
                />
            ) : (
                <ol className="mt-5 space-y-3">
                    {records.map((record) => (
                        <li
                            className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                            key={getRecordId(record)}
                        >
                            <p className="text-xs font-semibold text-slate-500">
                                {formatDate(record.fecha)}
                            </p>
                            {isWeighing ? (
                                <div className="mt-1">
                                    <p className="font-bold text-slate-900">
                                        {record.peso_promedio_g} g
                                    </p>
                                    <p className="mt-1 text-sm text-slate-600">
                                        {record.aves_muestreadas} aves
                                        muestreadas
                                        {record.uniformidad_pct != null &&
                                            ` · Uniformidad ${record.uniformidad_pct}%`}
                                    </p>
                                </div>
                            ) : (
                                <div className="mt-1">
                                    <p className="font-bold text-slate-900">
                                        {eventTypeLabels[record.tipo_evento] ??
                                            record.tipo_evento}
                                    </p>
                                    <p className="mt-1 wrap-break-word text-sm leading-5 text-slate-600">
                                        {record.descripcion}
                                    </p>
                                    {record.observacion && (
                                        <p className="mt-2 wrap-break-word text-sm text-slate-500">
                                            {record.observacion}
                                        </p>
                                    )}
                                </div>
                            )}
                            <div className="mt-4 flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    className={secondaryButtonClassName}
                                    onClick={() => onEdit(record)}
                                    aria-label={`Corregir registro del ${formatDate(record.fecha)}`}
                                >
                                    Corregir
                                </button>
                                <button
                                    type="button"
                                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-800 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                                    onClick={() => onCancel(record)}
                                    disabled={cancelingRecordId === getRecordId(record)}
                                    aria-label={`Anular registro del ${formatDate(record.fecha)}`}
                                >
                                    {cancelingRecordId === getRecordId(record)
                                        ? "Anulando..."
                                        : "Anular"}
                                </button>
                            </div>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}
