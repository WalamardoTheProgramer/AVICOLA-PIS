import { formatDate } from "../utils/formatDate.js";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "./LoadingSkeleton.jsx";
import { cardClassName, secondaryButtonClassName } from "./PageLayout.jsx";
import { Alert, Badge, EmptyState } from "./UIPrimitives.jsx";

export default function DailyRecordHistory({
    lotId,
    records,
    loading,
    error,
    actionError,
    onRetry,
    onEdit,
    onCancel,
    cancelingRecordId,
}) {
    return (
        <section
            className={`${cardClassName} p-5 sm:p-6`}
            aria-labelledby="daily-history"
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2
                        id="daily-history"
                        className="text-lg font-bold text-slate-900"
                    >
                        {lotId
                            ? `Registros del lote ${lotId}`
                            : "Todos los registros"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Listado completo de registros diarios activos del lote.
                    </p>
                </div>
                {actionError && (
                    <Alert tone="error" className="mt-4">
                        No se pudo borrar el registro: {actionError}
                    </Alert>
                )}
                <span className="rounded-full bg-cream px-3 py-1 text-xs font-bold text-slate-700">
                    {records.length} registros
                </span>
            </div>
            {loading ? (
                <SkeletonStatus
                    label="Cargando registros diarios"
                    className="mt-4 divide-y divide-slate-100"
                >
                    {[0, 1, 2].map((item) => (
                        <div key={item} className="py-4">
                            <SkeletonBlock className="h-4 w-36" />
                            <SkeletonBlock className="mt-2 h-4 w-4/5" />
                        </div>
                    ))}
                </SkeletonStatus>
            ) : error ? (
                <div
                    role="alert"
                    className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                    <span>No se pudo cargar el historial: {error}</span>
                    <RetryButton onClick={onRetry} />
                </div>
            ) : records.length === 0 ? (
                <EmptyState
                    className="mt-4"
                    title="Aún no hay registros"
                    description="Los registros de este lote aparecerán aquí."
                />
            ) : (
                <ol className="mt-4 divide-y divide-slate-100">
                    {records.map((record) => (
                        <li
                            key={record.registro_id}
                            className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                        >
                            <div>
                                <p className="font-semibold text-slate-900">
                                    {formatDate(record.fecha)}
                                    <span className="ml-2 text-sm font-medium text-slate-500">
                                        Día {record.edad_lote_dias}
                                    </span>
                                </p>
                                <p className="mt-1 text-sm leading-5 text-slate-600">
                                    Bajas:{" "}
                                    {Number(record.mortalidad_dia) +
                                        Number(record.descarte_dia)}{" "}
                                    · Alimento: {record.alimento_servido_kg} kg ·
                                    Agua: {record.agua_consumida_lt ?? "Sin dato"}{" "}
                                    L · Huevos: {record.huevos_totales}
                                </p>
                                {(record.signos_observados ||
                                    record.nota_galponero) && (
                                    <p className="mt-1 wrap-break-word text-sm text-slate-500">
                                        {[
                                            record.signos_observados,
                                            record.nota_galponero,
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </p>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge>
                                    Cama{" "}
                                    {{
                                        SECA: "seca",
                                        HUMEDA: "húmeda",
                                        APELMAZADA: "apelmazada",
                                    }[record.estado_cama] ?? record.estado_cama}
                                </Badge>
                                <button
                                    type="button"
                                    className={secondaryButtonClassName}
                                    onClick={() => onEdit(record)}
                                    aria-label={`Editar registro del ${formatDate(record.fecha)}`}
                                >
                                    Editar
                                </button>
                                <button
                                    type="button"
                                    className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-800 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                                    onClick={() => onCancel(record)}
                                    disabled={
                                        cancelingRecordId ===
                                        String(record.registro_id)
                                    }
                                    aria-label={`Borrar registro del ${formatDate(record.fecha)}`}
                                >
                                    {cancelingRecordId ===
                                    String(record.registro_id)
                                        ? "Borrando..."
                                        : "Borrar"}
                                </button>
                            </div>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}
