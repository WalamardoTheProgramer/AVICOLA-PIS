import { useEffect, useState } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { motion } from "motion/react";
import { Link, useNavigate } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
import AvicolaWorldExplorer from "../components/AvicolaWorldExplorer.jsx";
import {
    AdminAlertsPanel,
    WorkerHomePanel,
} from "../components/DashboardRolePanels.jsx";
import MascotGreeting from "../components/MascotGreeting.jsx";
import UnseenShowcaseGallery from "../components/UnseenShowcaseGallery.jsx";
import { cardClassName } from "../components/PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import { localDateValue } from "../utils/localDateValue.js";

const numberFormatter = new Intl.NumberFormat("es-CO");
const compactNumberFormatter = new Intl.NumberFormat("es-CO", {
    notation: "compact",
    maximumFractionDigits: 1,
});
const dateFormatter = new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
});
const revealItem = {
    hidden: { opacity: 0, y: 14 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    },
};
const staggerItems = {
    hidden: {},
    visible: {
        transition: { delayChildren: 0.04, staggerChildren: 0.07 },
    },
};

function formatMetric(value, unit, decimals = 0) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) {
        return "Sin dato";
    }

    const formatted = new Intl.NumberFormat("es-CO", {
        maximumFractionDigits: decimals,
    }).format(Number(value));

    return unit ? `${formatted} ${unit}` : formatted;
}

function formatDate(value) {
    if (!value) return "Sin registros";
    return dateFormatter.format(new Date(`${value}T00:00:00`));
}

function StatCard({ index, label, value, detail, marker }) {
    return (
        <motion.article
            variants={revealItem}
            whileHover={{ y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`${cardClassName} group p-6 transition-colors hover:border-ink/25`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-baseline gap-2">
                    <span className="font-mono text-[11px] font-semibold text-ink/40">
                        {index}
                    </span>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink/65">
                        {label}
                    </p>
                </div>
                <span className="rounded-full border border-ink/12 bg-cream px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-ink/70">
                    {marker}
                </span>
            </div>
            <p className="mt-5 text-4xl font-bold tracking-tight text-ink">
                {value}
            </p>
            <p className="mt-1.5 text-xs font-medium text-ink/55">{detail}</p>
        </motion.article>
    );
}

function MetricCard({ label, value, detail }) {
    return (
        <div className="rounded-2xl border border-ink/10 bg-plaster/70 p-4 transition-colors hover:border-ink/25">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink/55">
                {label}
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-ink">
                {value}
            </p>
            <p className="mt-1 text-xs text-ink/55">{detail}</p>
        </div>
    );
}

export default function DashboardPage() {
    const { user } = useSession();
    const navigate = useNavigate();
    const [finca, setFinca] = useState(null);
    const [lots, setLots] = useState([]);
    const [selectedLotId, setSelectedLotId] = useState("");
    const [indicators, setIndicators] = useState(null);
    const [error, setError] = useState("");
    const [indicatorError, setIndicatorError] = useState("");
    const [loading, setLoading] = useState(true);
    const [indicatorLoading, setIndicatorLoading] = useState(false);
    const [rolePanelLoading, setRolePanelLoading] = useState(true);
    const [rolePanelError, setRolePanelError] = useState("");
    const [pendingDailyLots, setPendingDailyLots] = useState([]);
    const [assignedPlans, setAssignedPlans] = useState([]);
    const [productionAlerts, setProductionAlerts] = useState([]);

    useEffect(() => {
        let active = true;

        async function loadDashboard() {
            try {
                const fincaResult = await api.finca();
                const lotsResult = await api.lots(fincaResult.data.finca_id);

                if (!active) return;

                setFinca(fincaResult.data);
                setLots(lotsResult.data);
                const firstActiveLot = lotsResult.data.find(
                    (lot) => lot.estado === "ACTIVO",
                );
                setSelectedLotId(
                    firstActiveLot ? String(firstActiveLot.lote_id) : "",
                );
            } catch (requestError) {
                if (active) setError(requestError.message);
            } finally {
                if (active) setLoading(false);
            }
        }

        loadDashboard();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!finca || !selectedLotId) {
            setIndicators(null);
            setIndicatorError("");
            setIndicatorLoading(false);
            return undefined;
        }

        let active = true;
        setIndicators(null);
        setIndicatorError("");
        setIndicatorLoading(true);

        api.indicators(finca.finca_id, Number(selectedLotId))
            .then((result) => {
                if (active) setIndicators(result.data);
            })
            .catch((requestError) => {
                if (active) setIndicatorError(requestError.message);
            })
            .finally(() => {
                if (active) setIndicatorLoading(false);
            });

        return () => {
            active = false;
        };
    }, [finca, selectedLotId]);

    const activeLots = lots.filter((lot) => lot.estado === "ACTIVO");

    useEffect(() => {
        if (loading || error || !finca) return undefined;

        const controller = new AbortController();
        let active = true;
        const activeLotList = lots.filter((lot) => lot.estado === "ACTIVO");
        const todayValue = localDateValue();
        setRolePanelLoading(true);
        setRolePanelError("");

        async function loadRolePanels() {
            try {
                if (user?.rol === "TRABAJADOR") {
                    const [planResult, ...recordResults] = await Promise.all([
                        api.actionPlans(finca.finca_id, {
                            signal: controller.signal,
                        }),
                        ...activeLotList.map((lot) =>
                            api.dailyRecords(
                                finca.finca_id,
                                Number(lot.lote_id),
                                { signal: controller.signal },
                            ),
                        ),
                    ]);
                    if (!active) return;
                    setAssignedPlans(
                        planResult.data.filter(
                            (plan) =>
                                String(plan.responsable_usuario_id) ===
                                    String(user.usuario_id) &&
                                !["COMPLETADO", "CANCELADO"].includes(
                                    plan.estado,
                                ),
                        ),
                    );
                    setPendingDailyLots(
                        activeLotList.filter(
                            (_lot, index) =>
                                !recordResults[index].data.some(
                                    (record) => record.fecha === todayValue,
                                ),
                        ),
                    );
                } else {
                    const results = await Promise.all(
                        activeLotList.map((lot) =>
                            api.deviations(
                                finca.finca_id,
                                Number(lot.lote_id),
                                { signal: controller.signal },
                            ),
                        ),
                    );
                    if (!active) return;
                    setProductionAlerts(
                        results.flatMap((result, index) =>
                            result.data.desviaciones.map((alert) => ({
                                ...alert,
                                lote_id: activeLotList[index].lote_id,
                            })),
                        ),
                    );
                }
            } catch (requestError) {
                if (active && requestError.name !== "AbortError") {
                    setRolePanelError(requestError.message);
                }
            } finally {
                if (active && !controller.signal.aborted) {
                    setRolePanelLoading(false);
                }
            }
        }

        loadRolePanels();
        return () => {
            active = false;
            controller.abort();
        };
    }, [error, finca, loading, lots, user?.rol, user?.usuario_id]);
    const closedLots = lots.filter((lot) => lot.estado === "CERRADO");
    const currentPopulation = activeLots.reduce(
        (total, lot) => total + Number(lot.poblacion_actual ?? 0),
        0,
    );
    const chartData = activeLots.map((lot) => ({
        name: `Lote ${lot.lote_id}`,
        population: Number(lot.poblacion_actual ?? 0),
    }));
    const weightHistory = Array.isArray(indicators?.data?.historial_pesajes)
        ? indicators.data.historial_pesajes
        : [];
    const weightChartData = weightHistory.map((record) => ({
        ...record,
        edad_lote_dias: Number(record.edad_lote_dias),
        peso_promedio_g: Number(record.peso_promedio_g),
        peso_esperado_g:
            record.peso_esperado_g === null
                ? null
                : Number(record.peso_esperado_g),
    }));
    const recentLots = [...lots]
        .sort((a, b) => b.fecha_ingreso.localeCompare(a.fecha_ingreso))
        .slice(0, 4);
    const firstName = user?.nombre?.trim().split(/\s+/)[0] ?? "equipo";
    const today = new Intl.DateTimeFormat("es-CO", {
        weekday: "long",
        day: "numeric",
        month: "long",
    }).format(new Date());
    const displayDate = today.charAt(0).toUpperCase() + today.slice(1);
    const indicatorData = indicators?.data;
    const mortality = indicatorData?.fecha_ultimo_registro
        ? indicatorData.mortalidad_acumulada_pct
        : null;

    return (
        <>
            <AppNavigation />
            <main className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
                <div className="mx-auto max-w-7xl space-y-7">
                    {/* Serene Translucent Architectural Stage — JARVIS Centerpiece */}
                    <motion.section
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                            duration: 0.48,
                            ease: [0.22, 1, 0.36, 1],
                        }}
                        className="relative isolate overflow-hidden rounded-[2rem] border border-white/70 bg-white/46 px-6 py-8 text-ink shadow-[0_24px_60px_-28px_rgba(33,33,33,0.15)] backdrop-blur-md sm:px-10 sm:py-11"
                    >
                        <div className="relative grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center lg:gap-12">
                            <div className="min-w-0 max-w-xl">
                                <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-ink/12 bg-white/75 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-ink/75">
                                    <span className="size-1.5 rounded-full bg-olive animate-pulse" />
                                    {displayDate} · {finca?.nombre ?? "Finca avícola"}
                                </p>
                                <h1 className="wrap-break-word text-4xl font-bold tracking-tight text-ink sm:text-5xl sm:leading-[1.03]">
                                    Resumen de{" "}
                                    <span className="font-editorial font-normal text-ink/90">
                                        tu finca
                                    </span>
                                </h1>
                                <p className="mt-4 max-w-lg text-sm leading-6 text-ink/70 sm:text-base">
                                    JARVIS supervisa tus lotes en tiempo real, compara las curvas zootécnicas y detecta desviaciones al instante.
                                </p>

                                {finca?.zona_region && (
                                    <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-ink/50">
                                        Región: {finca.zona_region}
                                    </p>
                                )}

                                <div className="mt-7 flex flex-wrap gap-3">
                                    <Link
                                        to="/registro-diario"
                                        className="group inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-plaster transition hover:bg-olive hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                                    >
                                        <span className="pill-roll-track">
                                            <span className="pill-roll-primary">
                                                Registrar actividad <span aria-hidden="true">↘</span>
                                            </span>
                                            <span aria-hidden="true" className="pill-roll-clone">
                                                Registrar actividad <span>↘</span>
                                            </span>
                                        </span>
                                    </Link>
                                    <Link
                                        to="/lotes"
                                        className="inline-flex min-h-11 items-center justify-center rounded-full border border-ink/20 bg-white/75 px-6 py-2.5 text-sm font-semibold text-ink transition hover:border-ink hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                                    >
                                        Gestionar lotes ↘
                                    </Link>
                                    <Link
                                        to="/asistente"
                                        className="inline-flex min-h-11 items-center justify-center rounded-full border border-ink/15 bg-cream/80 px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-ink hover:bg-cream"
                                    >
                                        Estudio JARVIS ↘
                                    </Link>
                                </div>
                            </div>
                            <MascotGreeting name={firstName} />
                        </div>
                    </motion.section>

                    {error && (
                        <div
                            role="alert"
                            className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-800"
                        >
                            No se pudo cargar el resumen de la finca: {error}
                        </div>
                    )}

                    {loading ? (
                        <p
                            role="status"
                            className={`${cardClassName} px-6 py-8 text-sm text-ink/60`}
                        >
                            Cargando datos de la finca...
                        </p>
                    ) : (
                        <>
                            <motion.section
                                aria-label="Resumen de la finca"
                                variants={staggerItems}
                                initial="hidden"
                                whileInView="visible"
                                viewport={{ once: true, amount: 0.15 }}
                                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                            >
                                <StatCard
                                    index="01"
                                    label="Lotes activos"
                                    value={numberFormatter.format(activeLots.length)}
                                    detail="En operación actualmente"
                                    marker="ACTIVOS"
                                />
                                <StatCard
                                    index="02"
                                    label="Población actual"
                                    value={numberFormatter.format(currentPopulation)}
                                    detail="Aves vivas en galpones"
                                    marker="AVES"
                                />
                                <StatCard
                                    index="03"
                                    label="Lotes cerrados"
                                    value={numberFormatter.format(closedLots.length)}
                                    detail="Historial productivo"
                                    marker="HISTORIAL"
                                />
                            </motion.section>

                            <motion.section
                                variants={staggerItems}
                                initial="hidden"
                                whileInView="visible"
                                viewport={{ once: true, amount: 0.12 }}
                                className="grid gap-5 lg:grid-cols-5"
                            >
                                <motion.article
                                    variants={revealItem}
                                    whileHover={{ y: -2 }}
                                    transition={{ duration: 0.2, ease: "easeOut" }}
                                    className={`${cardClassName} min-w-0 p-6 lg:col-span-3`}
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-xl font-bold tracking-tight text-ink">
                                                Población por{" "}
                                                <span className="font-editorial font-normal">
                                                    lote
                                                </span>
                                            </h2>
                                            <p className="mt-1 text-xs text-ink/55">
                                                Aves registradas en cada lote activo
                                            </p>
                                        </div>
                                        <span className="rounded-full border border-ink/12 bg-cream px-3 py-1 text-xs font-semibold text-ink">
                                            {activeLots.length} activos
                                        </span>
                                    </div>

                                    {chartData.length > 0 ? (
                                        <div className="mt-6 h-64 min-w-0">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <BarChart
                                                    data={chartData}
                                                    margin={{
                                                        top: 8,
                                                        right: 8,
                                                        left: 0,
                                                        bottom: 0,
                                                    }}
                                                >
                                                    <CartesianGrid
                                                        vertical={false}
                                                        stroke="#e5ded4"
                                                    />
                                                    <XAxis
                                                        dataKey="name"
                                                        axisLine={false}
                                                        tickLine={false}
                                                        tick={{
                                                            fill: "#57534e",
                                                            fontSize: 12,
                                                        }}
                                                        dy={8}
                                                    />
                                                    <YAxis
                                                        axisLine={false}
                                                        tickLine={false}
                                                        tick={{
                                                            fill: "#57534e",
                                                            fontSize: 12,
                                                        }}
                                                        tickFormatter={(value) =>
                                                            compactNumberFormatter.format(
                                                                Number(value),
                                                            )
                                                        }
                                                        width={48}
                                                    />
                                                    <Tooltip
                                                        cursor={{
                                                            fill: "#efe8df",
                                                            fillOpacity: 0.65,
                                                        }}
                                                        formatter={(value) => [
                                                            `${numberFormatter.format(Number(value))} aves`,
                                                            "Población",
                                                        ]}
                                                        contentStyle={{
                                                            backgroundColor: "#161615",
                                                            color: "#F4EFEA",
                                                            border: "1px solid rgba(255,255,255,0.12)",
                                                            borderRadius: "14px",
                                                        }}
                                                        itemStyle={{ color: "#C5D89D" }}
                                                        labelStyle={{ color: "#ffffff", fontWeight: 700 }}
                                                    />
                                                    <Bar
                                                        dataKey="population"
                                                        fill="#212121"
                                                        radius={[10, 10, 0, 0]}
                                                        maxBarSize={56}
                                                    />
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </div>
                                    ) : (
                                        <div className="mt-5 grid min-h-64 place-items-center rounded-2xl bg-plaster/70 px-6 text-center">
                                            <div>
                                                <p className="font-semibold text-ink">
                                                    Aún no hay lotes activos
                                                </p>
                                                <p className="mt-1 text-sm text-ink/60">
                                                    Crea o activa un lote para ver su población aquí.
                                                </p>
                                                <Link
                                                    to="/lotes"
                                                    className="mt-4 inline-flex rounded-full border border-ink/20 px-4 py-1.5 text-xs font-bold text-ink hover:bg-ink hover:text-plaster"
                                                >
                                                    Ir a lotes ↘
                                                </Link>
                                            </div>
                                        </div>
                                    )}
                                </motion.article>

                                <motion.article
                                    variants={revealItem}
                                    whileHover={{ y: -2 }}
                                    transition={{ duration: 0.2, ease: "easeOut" }}
                                    className={`${cardClassName} min-w-0 p-6 lg:col-span-2`}
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-xl font-bold tracking-tight text-ink">
                                                Indicadores{" "}
                                                <span className="font-editorial font-normal">
                                                    recientes
                                                </span>
                                            </h2>
                                            <p className="mt-1 text-xs text-ink/55">
                                                Último dato disponible del lote
                                            </p>
                                        </div>
                                        {activeLots.length > 0 && (
                                            <label className="sr-only" htmlFor="dashboard-lot">
                                                Seleccionar lote
                                            </label>
                                        )}
                                        {activeLots.length > 0 && (
                                            <select
                                                id="dashboard-lot"
                                                value={selectedLotId}
                                                onChange={(event) =>
                                                    setSelectedLotId(event.target.value)
                                                }
                                                className="max-w-36 rounded-full border border-ink/15 bg-white px-3.5 py-1.5 text-xs font-semibold text-ink outline-none transition focus:border-ink"
                                            >
                                                {activeLots.map((lot) => (
                                                    <option
                                                        key={lot.lote_id}
                                                        value={lot.lote_id}
                                                    >
                                                        Lote {lot.lote_id}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                    </div>

                                    {activeLots.length === 0 ? (
                                        <div className="mt-5 grid min-h-64 place-items-center rounded-2xl bg-plaster/70 px-6 text-center">
                                            <p className="text-sm leading-6 text-ink/60">
                                                Los indicadores aparecerán cuando haya un lote activo.
                                            </p>
                                        </div>
                                    ) : indicatorLoading ? (
                                        <p
                                            role="status"
                                            className="mt-5 grid min-h-64 place-items-center rounded-2xl bg-plaster/70 text-sm text-ink/55"
                                        >
                                            Consultando indicadores...
                                        </p>
                                    ) : indicatorError ? (
                                        <p
                                            role="alert"
                                            className="mt-5 grid min-h-64 place-items-center rounded-2xl bg-red-50 px-5 text-center text-sm text-red-800"
                                        >
                                            No se pudieron cargar los indicadores:{" "}
                                            {indicatorError}
                                        </p>
                                    ) : (
                                        <div className="mt-5 grid gap-3">
                                            <MetricCard
                                                label="Peso promedio"
                                                value={formatMetric(
                                                    indicatorData?.peso_promedio_g,
                                                    "g",
                                                    1,
                                                )}
                                                detail={`Último pesaje: ${formatDate(indicatorData?.fecha_ultimo_pesaje)}`}
                                            />
                                            <MetricCard
                                                label="Alimento por ave"
                                                value={formatMetric(
                                                    indicatorData?.alimento_por_ave_g,
                                                    "g",
                                                    1,
                                                )}
                                                detail={`Último registro: ${formatDate(indicatorData?.fecha_ultimo_registro)}`}
                                            />
                                            <MetricCard
                                                label="Mortalidad acumulada"
                                                value={formatMetric(mortality, "%", 2)}
                                                detail="Calculada sobre la población inicial"
                                            />
                                            <Link
                                                to="/desviaciones"
                                                className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-ink underline decoration-ink/30 underline-offset-4 transition hover:decoration-ink"
                                            >
                                                Revisar desviaciones
                                                <span aria-hidden="true">↘</span>
                                            </Link>
                                        </div>
                                    )}
                                </motion.article>
                            </motion.section>

                            <motion.section
                                variants={staggerItems}
                                initial="hidden"
                                whileInView="visible"
                                viewport={{ once: true, amount: 0.12 }}
                                aria-label="Evolución del peso del lote"
                            >
                                <motion.article
                                    variants={revealItem}
                                    className={`${cardClassName} min-w-0 p-6`}
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-xl font-bold tracking-tight text-ink">
                                                Evolución del{" "}
                                                <span className="font-editorial font-normal">
                                                    peso
                                                </span>
                                            </h2>
                                            <p className="mt-1 text-xs text-ink/55">
                                                Peso promedio registrado frente a la curva estándar
                                            </p>
                                        </div>
                                        {weightChartData.length > 0 && (
                                            <span className="rounded-full border border-ink/12 bg-cream px-3 py-1 text-xs font-semibold text-ink">
                                                Últimos {weightChartData.length} pesajes
                                            </span>
                                        )}
                                    </div>

                                    {activeLots.length === 0 ? (
                                        <div className="mt-5 grid min-h-64 place-items-center rounded-2xl bg-plaster/70 px-6 text-center">
                                            <p className="text-sm leading-6 text-ink/60">
                                                Activa un lote para consultar su evolución de peso.
                                            </p>
                                        </div>
                                    ) : indicatorLoading ? (
                                        <p
                                            role="status"
                                            className="mt-5 grid min-h-64 place-items-center rounded-2xl bg-plaster/70 text-sm text-ink/55"
                                        >
                                            Cargando historial de pesajes...
                                        </p>
                                    ) : indicatorError ? (
                                        <p
                                            role="alert"
                                            className="mt-5 grid min-h-64 place-items-center rounded-2xl bg-red-50 px-5 text-center text-sm text-red-800"
                                        >
                                            No se pudo cargar el historial: {indicatorError}
                                        </p>
                                    ) : weightChartData.length === 0 ? (
                                        <div className="mt-5 grid min-h-64 place-items-center rounded-2xl bg-plaster/70 px-6 text-center">
                                            <div>
                                                <p className="font-semibold text-ink">
                                                    Aún no hay pesajes registrados
                                                </p>
                                                <p className="mt-1 text-sm text-ink/60">
                                                    Registra un pesaje semanal para iniciar la comparación con la curva estándar.
                                                </p>
                                                <Link
                                                    to="/pesajes"
                                                    state={{ lotId: selectedLotId }}
                                                    className="mt-4 inline-flex rounded-full border border-ink/20 px-4 py-1.5 text-xs font-bold text-ink hover:bg-ink hover:text-plaster"
                                                >
                                                    Ir a pesajes ↘
                                                </Link>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="mt-6 h-72 min-w-0">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <LineChart
                                                    data={weightChartData}
                                                    margin={{
                                                        top: 8,
                                                        right: 12,
                                                        left: 0,
                                                        bottom: 4,
                                                    }}
                                                >
                                                    <CartesianGrid
                                                        vertical={false}
                                                        stroke="#e5ded4"
                                                    />
                                                    <XAxis
                                                        dataKey="edad_lote_dias"
                                                        axisLine={false}
                                                        tickLine={false}
                                                        tick={{
                                                            fill: "#57534e",
                                                            fontSize: 12,
                                                        }}
                                                        tickFormatter={(value) => `${value} d`}
                                                        dy={8}
                                                    />
                                                    <YAxis
                                                        axisLine={false}
                                                        tickLine={false}
                                                        tick={{
                                                            fill: "#57534e",
                                                            fontSize: 12,
                                                        }}
                                                        tickFormatter={(value) =>
                                                            compactNumberFormatter.format(
                                                                Number(value),
                                                            )
                                                        }
                                                        width={48}
                                                    />
                                                    <Tooltip
                                                        labelFormatter={(age, payload) =>
                                                            payload?.[0]?.payload?.fecha
                                                                ? `${formatDate(payload[0].payload.fecha)} · día ${age}`
                                                                : `Día ${age}`
                                                        }
                                                        formatter={(value, name) => [
                                                            `${numberFormatter.format(Number(value))} g`,
                                                            name,
                                                        ]}
                                                        contentStyle={{
                                                            backgroundColor: "#161615",
                                                            color: "#F4EFEA",
                                                            border: "1px solid rgba(255,255,255,0.12)",
                                                            borderRadius: "14px",
                                                        }}
                                                        labelStyle={{ color: "#ffffff", fontWeight: 700 }}
                                                    />
                                                    <Legend />
                                                    <Line
                                                        type="monotone"
                                                        dataKey="peso_esperado_g"
                                                        name="Peso esperado"
                                                        stroke="#9a958d"
                                                        strokeDasharray="5 5"
                                                        strokeWidth={2}
                                                        dot={false}
                                                        connectNulls={false}
                                                    />
                                                    <Line
                                                        type="monotone"
                                                        dataKey="peso_promedio_g"
                                                        name="Peso promedio"
                                                        stroke="#212121"
                                                        strokeWidth={2.5}
                                                        activeDot={{ r: 5, fill: "#7D8E60" }}
                                                        dot={{ r: 3, fill: "#212121" }}
                                                        connectNulls={false}
                                                    />
                                                </LineChart>
                                            </ResponsiveContainer>
                                        </div>
                                    )}
                                </motion.article>
                            </motion.section>

                            <motion.section
                                initial={{ opacity: 0, y: 14 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.1 }}
                                transition={{
                                    duration: 0.42,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                                className={`${cardClassName} overflow-hidden`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 px-6 py-5">
                                    <div>
                                        <h2 className="text-xl font-bold tracking-tight text-ink">
                                            Lotes{" "}
                                            <span className="font-editorial font-normal">
                                                recientes
                                            </span>
                                        </h2>
                                        <p className="mt-1 text-xs text-ink/55">
                                            Estado y población de tus últimos ciclos productivos
                                        </p>
                                    </div>
                                    <Link
                                        to="/lotes"
                                        className="rounded-full border border-ink/15 px-4 py-1.5 text-xs font-bold text-ink transition hover:bg-ink hover:text-plaster"
                                    >
                                        Ver todos ↘
                                    </Link>
                                </div>

                                {recentLots.length === 0 ? (
                                    <div className="px-6 py-10 text-center">
                                        <p className="font-semibold text-ink">
                                            Todavía no hay lotes registrados
                                        </p>
                                        <p className="mt-1 text-sm text-ink/60">
                                            Crea el primer lote para iniciar el seguimiento de tu finca.
                                        </p>
                                        <Link
                                            to="/lotes"
                                            className="mt-4 inline-flex rounded-full bg-ink px-5 py-2.5 text-xs font-bold text-plaster transition hover:bg-olive hover:text-ink"
                                        >
                                            Crear lote ↘
                                        </Link>
                                    </div>
                                ) : (
                                    <ul className="divide-y divide-ink/8">
                                        {recentLots.map((lot) => (
                                            <li
                                                className="flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-plaster/40 sm:flex-row sm:items-center sm:justify-between"
                                                key={`${lot.finca_id}-${lot.lote_id}`}
                                            >
                                                <div className="flex min-w-0 items-center gap-3.5">
                                                    <span className="grid size-11 shrink-0 place-items-center rounded-full border border-ink/12 bg-cream font-mono text-xs font-bold text-ink">
                                                        #{lot.lote_id}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="truncate font-bold text-ink">
                                                            Lote {lot.lote_id}
                                                            <span className="font-normal text-ink/55">
                                                                {" "}
                                                                · Galpón {lot.galpon_id}
                                                            </span>
                                                        </p>
                                                        <p className="mt-0.5 text-xs text-ink/55">
                                                            Ingreso {formatDate(lot.fecha_ingreso)}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between gap-4 sm:justify-end">
                                                    <span className="text-sm font-semibold text-ink/80">
                                                        {numberFormatter.format(
                                                            Number(lot.poblacion_actual ?? 0),
                                                        )}{" "}
                                                        aves
                                                    </span>
                                                    <span
                                                        className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                                                            lot.estado === "ACTIVO"
                                                                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                                                : "border-ink/15 bg-sand/50 text-ink/70"
                                                        }`}
                                                    >
                                                        {lot.estado === "ACTIVO"
                                                            ? "Activo"
                                                            : "Cerrado"}
                                                    </span>
                                                    {lot.estado === "ACTIVO" && (
                                                        <Link
                                                            to="/registro-diario"
                                                            state={{
                                                                lotId: lot.lote_id,
                                                            }}
                                                            className="text-xs font-bold uppercase tracking-wider text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
                                                        >
                                                            Registrar ↘
                                                        </Link>
                                                    )}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </motion.section>

                            <UnseenShowcaseGallery />

                            <AvicolaWorldExplorer
                                fincaNombre={finca?.nombre || "Gestión Avícola"}
                                activeLots={activeLots}
                                onNavigateRoute={(path) => navigate(path)}
                            />

                            <motion.section
                                variants={revealItem}
                                initial="hidden"
                                whileInView="visible"
                                viewport={{ once: true, amount: 0.1 }}
                                className="space-y-4 pt-2"
                            >
                                <div className="flex flex-wrap items-end justify-between gap-2">
                                    <div>
                                        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-ink/55">
                                            Seguimiento operativo según rol
                                        </p>
                                        <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink">
                                            {user?.rol === "TRABAJADOR"
                                                ? "Pendientes y tareas del día"
                                                : "Alertas activas de producción"}
                                        </h2>
                                    </div>
                                    {user?.rol === "ADMINISTRADOR" && (
                                        <Link
                                            to="/administracion"
                                            className="rounded-full border border-ink/15 bg-white/75 px-4 py-1.5 text-xs font-bold text-ink transition hover:bg-ink hover:text-plaster"
                                        >
                                            Catálogos y galpones ↘
                                        </Link>
                                    )}
                                </div>
                                {user?.rol === "TRABAJADOR" ? (
                                    <WorkerHomePanel
                                        pendingLots={pendingDailyLots}
                                        assignedPlans={assignedPlans}
                                        loading={rolePanelLoading}
                                        error={rolePanelError}
                                    />
                                ) : (
                                    <AdminAlertsPanel
                                        alerts={productionAlerts}
                                        loading={rolePanelLoading}
                                        error={rolePanelError}
                                    />
                                )}
                            </motion.section>
                        </>
                    )}
                </div>
            </main>
        </>
    );
}
