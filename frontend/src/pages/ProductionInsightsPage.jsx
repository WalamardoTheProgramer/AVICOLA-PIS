import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import AppNavigation from "../components/AppNavigation.jsx";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "../components/LoadingSkeleton.jsx";
import MascotNote from "../components/MascotNote.jsx";
import PageLayout, {
    cardClassName,
} from "../components/PageLayout.jsx";
import { api } from "../api.js";
import { useSession } from "../context/SessionContext.jsx";
import useActiveLots from "../hooks/useActiveLots.js";
import { formatDate } from "../utils/formatDate.js";
import { SelectField } from "../components/UIPrimitives.jsx";

const metricLabels = [
    ["edad_lote_dias", "Edad del lote", "días"],
    ["poblacion_actual", "Población actual", "aves"],
    ["peso_promedio_g", "Peso promedio", "g"],
    ["uniformidad_pct", "Uniformidad", "%"],
    ["alimento_por_ave_g", "Alimento por ave", "g"],
    ["mortalidad_acumulada_pct", "Mortalidad acumulada", "%"],
    ["postura_pct", "Postura", "%"],
];
const targetLabels = [
    ["peso_esperado_g", "Peso esperado", "g"],
    ["consumo_ave_esperado_g", "Consumo esperado por ave", "g"],
    ["mortalidad_acum_max_pct", "Mortalidad máxima", "%"],
    ["postura_esperada_pct", "Postura esperada", "%"],
];
const formatNumber = new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 2,
});
const shortDateFormatter = new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
});

function metricValue(value, unit) {
    if (
        value === null ||
        value === undefined ||
        !Number.isFinite(Number(value))
    ) {
        return "Sin datos";
    }

    const formatted = formatNumber.format(Number(value));
    return unit ? `${formatted} ${unit}` : formatted;
}

export default function ProductionInsightsPage({
    focusSection = "indicadores",
}) {
    const { user } = useSession();
    const deviationsRef = useRef(null);
    const [searchParams, setSearchParams] = useSearchParams();
    const queryLotId = searchParams.get("lote") ?? "";
    const {
        lots,
        lotId,
        setLotId,
        loading: loadingLots,
        error,
        storageError: lotStorageError,
        refreshLots,
    } = useActiveLots(user.finca_id, {
        initialLotId: queryLotId,
        includeClosed: true,
    });
    const [indicators, setIndicators] = useState(null);
    const [deviations, setDeviations] = useState([]);
    const [loadingReport, setLoadingReport] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [reportError, setReportError] = useState("");
    const [deviationError, setDeviationError] = useState("");

    useEffect(() => {
        if (!lotId || searchParams.get("lote") === lotId) return;
        const nextSearchParams = new URLSearchParams(searchParams);
        nextSearchParams.set("lote", lotId);
        setSearchParams(nextSearchParams, { replace: true });
    }, [lotId, searchParams, setSearchParams]);

    useEffect(() => {
        if (!lotId) {
            setIndicators(null);
            setDeviations([]);
            setReportError("");
            setDeviationError("");
            setLoadingReport(false);
            return undefined;
        }

        let active = true;
        setLoadingReport(true);
        setReportError("");
        setDeviationError("");
        Promise.allSettled([
            api.indicators(user.finca_id, Number(lotId)),
            api.deviations(user.finca_id, Number(lotId)),
        ])
            .then(([indicatorResult, deviationResult]) => {
                if (!active) return;

                if (indicatorResult.status === "fulfilled") {
                    const indicatorData = indicatorResult.value.data;
                    const hasExpectedShape =
                        indicatorData &&
                        typeof indicatorData === "object" &&
                        !Array.isArray(indicatorData) &&
                        [...metricLabels, ...targetLabels].every(([key]) =>
                            Object.prototype.hasOwnProperty.call(
                                indicatorData,
                                key,
                            ),
                        ) &&
                        Array.isArray(indicatorData.historial_pesajes);

                    if (hasExpectedShape) {
                        setIndicators(indicatorData);
                    } else {
                        setIndicators(null);
                        setReportError(
                            "El servidor devolvió indicadores incompletos. Intenta actualizar.",
                        );
                    }
                } else {
                    setIndicators(null);
                    setReportError(
                        indicatorResult.reason?.message ??
                            "No fue posible consultar los indicadores.",
                    );
                }

                if (deviationResult.status === "fulfilled") {
                    const deviationData =
                        deviationResult.value.data?.desviaciones;
                    if (Array.isArray(deviationData)) {
                        setDeviations(deviationData);
                    } else {
                        setDeviations([]);
                        setDeviationError(
                            "El servidor devolvió alertas incompletas. Intenta actualizar.",
                        );
                    }
                } else {
                    setDeviations([]);
                    setDeviationError(
                        deviationResult.reason?.message ??
                            "No fue posible consultar las alertas.",
                    );
                }
            })
            .finally(() => {
                if (active) setLoadingReport(false);
            });

        return () => {
            active = false;
        };
    }, [lotId, refreshKey, user.finca_id]);

    const weightHistory = (indicators?.historial_pesajes ?? []).map(
        (record) => ({
            ...record,
            edad_lote_dias: Number(record.edad_lote_dias),
            peso_promedio_g: Number(record.peso_promedio_g),
            peso_esperado_g:
                record.peso_esperado_g === null
                    ? null
                    : Number(record.peso_esperado_g),
        }),
    );

    function retryReport() {
        setIndicators(null);
        setDeviations([]);
        setReportError("");
        setDeviationError("");
        setRefreshKey((current) => current + 1);
    }

    useEffect(() => {
        if (focusSection !== "desviaciones" || loadingReport || !lotId) return;
        const timer = window.setTimeout(() => {
            deviationsRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });
        }, 120);
        return () => window.clearTimeout(timer);
    }, [focusSection, loadingReport, lotId]);

    return (
        <>
            <AppNavigation />
            <PageLayout
                eyebrow="Seguimiento productivo"
                title={
                    focusSection === "desviaciones"
                        ? "Desviaciones e indicadores"
                        : "Indicadores y alertas"
                }
                description="Consulta el desempeño del lote y revisa las desviaciones frente a las metas disponibles."
                aside={
                    <MascotNote message="Las alertas orientan la revisión; no reemplazan el criterio técnico." />
                }
            >
                <section
                    className={`${cardClassName} grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,auto)] lg:items-end`}
                >
                    <div className="max-w-2xl">
                        <h2 className="text-lg font-bold text-slate-900">
                            Análisis por lote
                        </h2>
                        <p className="mt-1 text-sm leading-6 text-slate-600">
                            Elige un lote y consulta sus métricas, la tendencia
                            de peso y las alertas calculadas.
                        </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[minmax(12rem,1fr)_auto] lg:min-w-md">
                        <SelectField
                            label="Lote"
                            value={lotId}
                            disabled={
                                loadingLots ||
                                loadingReport ||
                                lots.length === 0
                            }
                            onChange={(event) => {
                                setIndicators(null);
                                setDeviations([]);
                                setReportError("");
                                setDeviationError("");
                                setLotId(event.target.value);
                            }}
                        >
                                {lots.length === 0 && (
                                    <option value="">Sin lotes</option>
                                )}
                                {lots.map((lot) => (
                                    <option
                                        key={`${lot.finca_id}-${lot.lote_id}`}
                                        value={lot.lote_id}
                                    >
                                        Lote {lot.lote_id} ·{" "}
                                        {lot.estado === "ACTIVO"
                                            ? "Activo"
                                            : "Cerrado"}
                                    </option>
                                ))}
                        </SelectField>
                        <button
                            type="button"
                            aria-label="Actualizar análisis"
                            title="Actualizar análisis"
                            className="inline-flex size-11 items-center justify-center self-end rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive disabled:cursor-not-allowed disabled:opacity-50"
                            disabled={!lotId || loadingLots || loadingReport}
                            onClick={() => {
                                retryReport();
                            }}
                        >
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                fill="none"
                                className={`size-4 ${loadingReport ? "animate-spin" : ""}`}
                            >
                                <path
                                    d="M20 7v5h-5M4 17v-5h5m-4.1-2a7 7 0 0 1 11.6-3L20 12M4 12l3.5 5a7 7 0 0 0 11.6-3"
                                    stroke="currentColor"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="1.7"
                                />
                            </svg>
                        </button>
                    </div>
                    <p className="text-xs text-slate-500 lg:col-span-2">
                        El análisis se actualiza al cambiar de lote; usa el
                        botón para consultar de nuevo.
                    </p>
                </section>

                {loadingLots && (
                    <SkeletonStatus
                        label="Cargando selector de lotes"
                        className={`${cardClassName} grid gap-3 p-5 sm:grid-cols-[minmax(12rem,1fr)_auto]`}
                    >
                        <SkeletonBlock className="h-11 w-full" />
                        <SkeletonBlock className="h-11 w-11" />
                    </SkeletonStatus>
                )}
                {!loadingLots && lots.length === 0 && !error && (
                    <section className={`${cardClassName} p-8 text-center`}>
                        <h2 className="text-lg font-bold text-slate-900">
                            Aún no hay lotes
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                            Crea un lote para comenzar a consultar sus
                            indicadores.
                        </p>
                        <Link
                            to="/lotes"
                            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-olive px-4 py-2.5 text-sm font-semibold text-slate-900"
                        >
                            Ver lotes
                        </Link>
                    </section>
                )}
                {error && (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        <span>No se pudieron cargar los lotes: {error}</span>
                        <RetryButton
                            onClick={() => refreshLots().catch(() => {})}
                        />
                    </div>
                )}
                {lotStorageError && (
                    <p
                        role="alert"
                        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                    >
                        {lotStorageError}
                    </p>
                )}
                {reportError && (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        <span>
                            No se pudieron cargar los indicadores: {reportError}
                        </span>
                        <RetryButton onClick={retryReport} />
                    </div>
                )}
                {loadingReport && (
                    <SkeletonStatus
                        label="Cargando indicadores y alertas"
                        className="space-y-5"
                    >
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            {metricLabels.map(([key]) => (
                                <article
                                    className={`${cardClassName} p-5`}
                                    key={key}
                                >
                                    <SkeletonBlock className="h-4 w-28" />
                                    <SkeletonBlock className="mt-4 h-8 w-24" />
                                    <SkeletonBlock className="mt-2 h-3 w-36" />
                                </article>
                            ))}
                        </div>
                        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
                            <article className={`${cardClassName} p-5`}>
                                <SkeletonBlock className="h-6 w-40" />
                                <SkeletonBlock className="mt-5 h-72 w-full" />
                            </article>
                            <article className={`${cardClassName} p-5`}>
                                <SkeletonBlock className="h-6 w-32" />
                                <div className="mt-5 space-y-3">
                                    {[0, 1, 2].map((item) => (
                                        <SkeletonBlock
                                            key={item}
                                            className="h-20 w-full"
                                        />
                                    ))}
                                </div>
                            </article>
                        </div>
                    </SkeletonStatus>
                )}
                {!loadingLots &&
                    lots.length > 0 &&
                    !lotId &&
                    !loadingReport &&
                    !error && (
                        <p
                            className={`${cardClassName} p-5 text-sm text-slate-600`}
                        >
                            Selecciona un lote para consultar sus indicadores y
                            alertas.
                        </p>
                    )}
                {indicators && !loadingReport && (
                    <>
                        <section
                            aria-label="Indicadores actuales"
                            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
                        >
                            {metricLabels.map(([key, label, unit]) => (
                                <article
                                    className={`${cardClassName} p-5`}
                                    key={key}
                                >
                                    <p className="text-sm font-semibold text-slate-500">
                                        {label}
                                    </p>
                                    <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                                        {metricValue(indicators[key], unit)}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        {key === "mortalidad_acumulada_pct"
                                            ? "Sobre la población inicial"
                                            : key === "peso_promedio_g"
                                              ? `Pesaje: ${indicators.fecha_ultimo_pesaje ? formatDate(indicators.fecha_ultimo_pesaje) : "Sin registros"}`
                                              : key === "poblacion_actual"
                                                ? `Último registro: ${indicators.fecha_ultimo_registro ? formatDate(indicators.fecha_ultimo_registro) : "Sin registros"}`
                                                : "Último valor disponible"}
                                    </p>
                                </article>
                            ))}
                        </section>

                        <section
                            aria-labelledby="standard-targets"
                            className="space-y-3"
                        >
                            <div>
                                <h2
                                    id="standard-targets"
                                    className="text-lg font-bold text-slate-900"
                                >
                                    Metas de la curva estándar
                                </h2>
                                <p className="mt-1 text-sm text-slate-600">
                                    Valores de referencia según la línea
                                    genética y edad registrada.
                                </p>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                {targetLabels.map(([key, label, unit]) => (
                                    <article
                                        className={`${cardClassName} p-4`}
                                        key={key}
                                    >
                                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            {label}
                                        </p>
                                        <p className="mt-2 text-lg font-bold text-slate-900">
                                            {metricValue(indicators[key], unit)}
                                        </p>
                                    </article>
                                ))}
                            </div>
                        </section>
                    </>
                )}

                {lotId && !loadingReport && (
                    <section
                        className={`grid gap-5 ${
                            indicators
                                ? "xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]"
                                : ""
                        }`}
                    >
                        {indicators && (
                            <article
                                className={`${cardClassName} min-w-0 p-5 sm:p-6`}
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h2 className="text-lg font-bold text-slate-900">
                                            Evolución del peso
                                        </h2>
                                        <p className="mt-1 text-sm text-slate-600">
                                            Peso promedio registrado frente a la
                                            curva estándar.
                                        </p>
                                    </div>
                                    {weightHistory.length > 0 && (
                                        <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-slate-700">
                                            {weightHistory.length} pesajes
                                        </span>
                                    )}
                                </div>
                                {weightHistory.length === 0 ? (
                                    <div className="mt-5 grid min-h-64 place-items-center rounded-xl bg-slate-50 px-6 text-center">
                                        <div>
                                            <p className="font-semibold text-slate-800">
                                                Sin pesajes para graficar
                                            </p>
                                            <p className="mt-1 text-sm text-slate-500">
                                                Registra los pesajes semanales
                                                para ver la tendencia.
                                            </p>
                                            <Link
                                                to={{
                                                    pathname: "/pesajes",
                                                    search: `?lote=${encodeURIComponent(lotId)}`,
                                                }}
                                                className="mt-4 inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-bold text-olive-dark underline underline-offset-4"
                                            >
                                                Ir a pesajes
                                            </Link>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mt-5 h-72 min-w-0">
                                        <ResponsiveContainer
                                            width="100%"
                                            height="100%"
                                        >
                                            <LineChart
                                                data={weightHistory}
                                                margin={{
                                                    top: 8,
                                                    right: 12,
                                                    left: 0,
                                                    bottom: 4,
                                                }}
                                            >
                                                <CartesianGrid
                                                    vertical={false}
                                                    stroke="#e8eadf"
                                                />
                                                <XAxis
                                                    dataKey="edad_lote_dias"
                                                    axisLine={false}
                                                    tickLine={false}
                                                    tick={{
                                                        fill: "#64748b",
                                                        fontSize: 12,
                                                    }}
                                                    tickFormatter={(value) =>
                                                        `${value} d`
                                                    }
                                                    dy={8}
                                                />
                                                <YAxis
                                                    axisLine={false}
                                                    tickLine={false}
                                                    tick={{
                                                        fill: "#64748b",
                                                        fontSize: 12,
                                                    }}
                                                    tickFormatter={(value) =>
                                                        formatNumber.format(
                                                            Number(value),
                                                        )
                                                    }
                                                    width={48}
                                                />
                                                <Tooltip
                                                    labelFormatter={(
                                                        age,
                                                        payload,
                                                    ) => {
                                                        const date =
                                                            payload?.[0]
                                                                ?.payload
                                                                ?.fecha;
                                                        return date
                                                            ? `${shortDateFormatter.format(new Date(`${date}T00:00:00Z`))} · día ${age}`
                                                            : `Día ${age}`;
                                                    }}
                                                    formatter={(
                                                        value,
                                                        name,
                                                    ) => [
                                                        `${formatNumber.format(Number(value))} g`,
                                                        name,
                                                    ]}
                                                    contentStyle={{
                                                        border: "1px solid #e2e8f0",
                                                        borderRadius: "12px",
                                                    }}
                                                />
                                                <Legend />
                                                <Line
                                                    type="monotone"
                                                    dataKey="peso_esperado_g"
                                                    name="Peso esperado"
                                                    stroke="#94a3b8"
                                                    strokeDasharray="5 5"
                                                    strokeWidth={2}
                                                    dot={false}
                                                    connectNulls={false}
                                                />
                                                <Line
                                                    type="monotone"
                                                    dataKey="peso_promedio_g"
                                                    name="Peso promedio"
                                                    stroke="var(--color-olive-dark)"
                                                    strokeWidth={2.5}
                                                    activeDot={{ r: 5 }}
                                                    dot={{ r: 3 }}
                                                />
                                            </LineChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}
                            </article>
                        )}

                        <article
                            ref={deviationsRef}
                            className={`${cardClassName} p-5 sm:p-6 ${
                                focusSection === "desviaciones"
                                    ? "ring-2 ring-ink/20"
                                    : ""
                            }`}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900">
                                        Desviaciones
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-600">
                                        Alertas según los datos y metas
                                        disponibles.
                                    </p>
                                </div>
                                <span className="rounded-full bg-cream px-3 py-1 text-xs font-bold text-slate-700">
                                    {deviations.length}
                                </span>
                            </div>
                            {deviationError ? (
                                <div
                                    role="alert"
                                    className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm leading-6 text-red-800"
                                >
                                    <span>
                                        No se pudieron cargar las alertas:{" "}
                                        {deviationError}
                                    </span>
                                    <RetryButton onClick={retryReport} />
                                </div>
                            ) : deviations.length === 0 ? (
                                <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-900">
                                    No hay desviaciones que mostrar con los
                                    datos disponibles.
                                </p>
                            ) : (
                                <ul className="mt-5 space-y-3">
                                    {deviations.map((item) => (
                                        <li
                                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                                            key={item.indicador}
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <h3 className="font-bold text-slate-900">
                                                    {item.nombre}
                                                </h3>
                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-bold ${item.nivel_alerta === "CRITICA" ? "bg-red-100 text-red-900" : "bg-amber-100 text-amber-900"}`}
                                                >
                                                    {item.nivel_alerta ===
                                                    "CRITICA"
                                                        ? "Crítica"
                                                        : "Preventiva"}
                                                </span>
                                            </div>
                                            <p className="mt-2 text-sm leading-5 text-slate-600">
                                                Actual:{" "}
                                                {metricValue(item.actual, "")} ·
                                                Meta:{" "}
                                                {metricValue(item.esperado, "")}
                                            </p>
                                            <p className="mt-1 text-xs font-semibold text-slate-500">
                                                Diferencia:{" "}
                                                {formatNumber.format(
                                                    Number(item.desviacion_pct),
                                                )}
                                                %
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <p className="mt-4 text-xs leading-5 text-slate-500">
                                El peso y consumo se comparan con la curva
                                genética; las alertas no son un diagnóstico
                                veterinario.
                            </p>
                        </article>
                    </section>
                )}
            </PageLayout>
        </>
    );
}
