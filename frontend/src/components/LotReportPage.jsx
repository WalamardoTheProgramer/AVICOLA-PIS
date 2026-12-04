import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppNavigation from "./AppNavigation.jsx";
import MascotNote from "./MascotNote.jsx";
import PageLayout, {
    cardClassName,
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
} from "./PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";

const indicatorLabels = {
    edad_lote_dias: "Edad del lote (días)",
    poblacion_actual: "Población actual",
    mortalidad_acumulada_pct: "Mortalidad acumulada (%)",
    alimento_por_ave_g: "Alimento servido por ave (g)",
    peso_promedio_g: "Peso promedio (g)",
    uniformidad_pct: "Uniformidad (%)",
    postura_pct: "Postura (%)",
    peso_esperado_g: "Peso esperado (g)",
    consumo_ave_esperado_g: "Consumo esperado por ave (g)",
    mortalidad_acum_max_pct: "Mortalidad máxima esperada (%)",
    postura_esperada_pct: "Postura esperada (%)",
};

function formatMetric(value) {
    if (value === null || value === undefined) return "Sin datos";
    const number = Number(value);
    return Number.isFinite(number)
        ? new Intl.NumberFormat("es-CO", {
              maximumFractionDigits: 2,
          }).format(number)
        : String(value);
}

export default function LotReportPage({ title, reportType }) {
    const { user } = useSession();
    const [lots, setLots] = useState([]);
    const [lotId, setLotId] = useState("");
    const [report, setReport] = useState(null);
    const [loadingLots, setLoadingLots] = useState(true);
    const [loadingReport, setLoadingReport] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        api.lots(user.finca_id)
            .then(({ data }) => {
                if (active) {
                    setLots(data);
                    setLotId(
                        String(
                            data.find((lot) => lot.estado === "ACTIVO")
                                ?.lote_id ?? "",
                        ),
                    );
                }
            })
            .catch((requestError) => {
                if (active) setError(requestError.message);
            })
            .finally(() => {
                if (active) setLoadingLots(false);
            });

        return () => {
            active = false;
        };
    }, [user.finca_id]);

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setReport(null);
        setLoadingReport(true);

        try {
            const loadReport =
                reportType === "deviations" ? api.deviations : api.indicators;
            const result = await loadReport(user.finca_id, Number(lotId));
            setReport(result.data.data);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setLoadingReport(false);
        }
    }

    const isDeviationReport = reportType === "deviations";
    const deviations = report?.desviaciones ?? [];

    return (
        <>
            <AppNavigation />
            <PageLayout
                eyebrow={isDeviationReport ? "Alertas" : "Seguimiento productivo"}
                title={title}
                description={
                    isDeviationReport
                        ? "Compara los resultados del lote con las metas disponibles y revisa las alertas."
                        : "Consulta los valores más recientes registrados para un lote."
                }
                aside={
                    !isDeviationReport ? (
                        <MascotNote message="Los datos dependen de los registros y pesajes guardados." />
                    ) : null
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
                {loadingLots && (
                    <p
                        role="status"
                        className={`${cardClassName} p-5 text-sm text-slate-600`}
                    >
                        Cargando lotes...
                    </p>
                )}
                {!loadingLots && lots.length === 0 && !error && (
                    <section className={`${cardClassName} p-8 text-center`}>
                        <h2 className="text-lg font-bold text-slate-900">
                            No hay lotes disponibles
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                            Crea un lote para comenzar a consultar sus datos.
                        </p>
                        <Link
                            to="/lotes"
                            className={`${primaryButtonClassName} mt-5`}
                        >
                            Ver lotes
                        </Link>
                    </section>
                )}
                {!loadingLots && lots.length > 0 && (
                    <form
                        className={`${cardClassName} flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:p-6`}
                        onSubmit={handleSubmit}
                    >
                        <label
                            className={`${fieldLabelClassName} min-w-0 flex-1`}
                        >
                            Lote
                            <select
                                className={inputClassName}
                                value={lotId}
                                disabled={loadingReport}
                                onChange={(event) => {
                                    setLotId(event.target.value);
                                    setReport(null);
                                    setError("");
                                }}
                                required
                            >
                                <option value="">Selecciona un lote</option>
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
                            </select>
                        </label>
                        <button
                            className={`${primaryButtonClassName} w-full sm:w-auto`}
                            type="submit"
                            disabled={!lotId || loadingReport}
                        >
                            {loadingReport ? "Consultando..." : "Consultar"}
                        </button>
                    </form>
                )}

                {loadingReport && (
                    <p
                        role="status"
                        className={`${cardClassName} p-5 text-sm text-slate-600`}
                    >
                        Consultando el análisis del lote...
                    </p>
                )}

                {report && isDeviationReport && (
                    <section className={`${cardClassName} p-5 sm:p-6`}>
                        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
                            <div className="max-w-3xl">
                                <h2 className="text-xl font-bold text-slate-900">
                                    Cómo se calculan las alertas
                                </h2>
                                <p className="mt-2 text-sm leading-6 text-slate-600">
                                    Peso y postura: preventiva desde 5% bajo la
                                    meta, crítica desde 10%. Alimento: preventiva
                                    desde 10% de diferencia, crítica desde 20%.
                                    Mortalidad: preventiva al alcanzar el 80%
                                    del máximo y crítica si lo supera.
                                </p>
                            </div>
                            <MascotNote message="Una alerta orienta la revisión; no reemplaza el criterio técnico." />
                        </div>

                        <div className="mt-5 flex flex-wrap items-center gap-3">
                            <span className="rounded-full bg-cream px-3 py-1.5 text-sm font-semibold text-slate-700">
                                {deviations.length}{" "}
                                {deviations.length === 1
                                    ? "alerta"
                                    : "alertas"}
                            </span>
                            <p className="text-sm text-slate-600">
                                Lote {report.lote_id} · cálculo{" "}
                                {report.fecha_calculo}
                            </p>
                        </div>

                        {deviations.length === 0 ? (
                            <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm font-medium text-emerald-900">
                                No hay desviaciones que mostrar con los datos
                                disponibles.
                            </p>
                        ) : (
                            <ul className="mt-5 grid gap-3 lg:grid-cols-2">
                                {deviations.map((item) => (
                                    <li
                                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                                        key={item.indicador}
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <h3 className="font-bold text-slate-900">
                                                {item.nombre}
                                            </h3>
                                            <span
                                                className={`rounded-full px-3 py-1 text-xs font-bold ${
                                                    item.nivel_alerta ===
                                                    "CRITICA"
                                                        ? "bg-red-100 text-red-900"
                                                        : "bg-amber-100 text-amber-900"
                                                }`}
                                            >
                                                {item.nivel_alerta === "CRITICA"
                                                    ? "Crítica"
                                                    : "Preventiva"}
                                            </span>
                                        </div>
                                        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                                            <div>
                                                <dt className="text-xs text-slate-500">
                                                    Actual
                                                </dt>
                                                <dd className="mt-1 font-semibold text-slate-900">
                                                    {formatMetric(item.actual)}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-xs text-slate-500">
                                                    Esperado
                                                </dt>
                                                <dd className="mt-1 font-semibold text-slate-900">
                                                    {formatMetric(
                                                        item.esperado,
                                                    )}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-xs text-slate-500">
                                                    Diferencia
                                                </dt>
                                                <dd className="mt-1 font-semibold text-slate-900">
                                                    {formatMetric(
                                                        item.desviacion_pct,
                                                    )}
                                                    %
                                                </dd>
                                            </div>
                                        </dl>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}

                {report && !isDeviationReport && (
                    <>
                        <section
                            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                            aria-label="Indicadores del lote"
                        >
                            {Object.entries(indicatorLabels).map(
                                ([key, label]) => (
                                    <article
                                        className={`${cardClassName} p-5`}
                                        key={key}
                                    >
                                        <p className="text-sm font-semibold text-slate-500">
                                            {label}
                                        </p>
                                        <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                                            {formatMetric(report[key])}
                                        </p>
                                    </article>
                                ),
                            )}
                        </section>
                        <section
                            className={`${cardClassName} grid gap-4 p-5 sm:grid-cols-2 sm:p-6`}
                        >
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Último registro diario
                                </p>
                                <p className="mt-1 font-semibold text-slate-900">
                                    {report.fecha_ultimo_registro ??
                                        "Sin registros"}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Último pesaje
                                </p>
                                <p className="mt-1 font-semibold text-slate-900">
                                    {report.fecha_ultimo_pesaje ??
                                        "Sin pesajes"}
                                </p>
                            </div>
                        </section>
                    </>
                )}
            </PageLayout>
        </>
    );
}
