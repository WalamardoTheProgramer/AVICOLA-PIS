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
import { Link } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
import MascotGreeting from "../components/MascotGreeting.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";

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
    hidden: { opacity: 0, y: 12 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
    },
};
const staggerItems = {
    hidden: {},
    visible: {
        transition: { delayChildren: 0.04, staggerChildren: 0.08 },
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

function StatCard({ label, value, detail, marker }) {
    return (
        <motion.article
            variants={revealItem}
            whileHover={{ y: -3 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/3"
        >
            <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-slate-500">{label}</p>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cream text-xs font-bold tracking-wide text-[#566545]">
                    {marker}
                </span>
            </div>
            <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                {value}
            </p>
            <p className="mt-1 text-sm text-slate-500">{detail}</p>
        </motion.article>
    );
}

function MetricCard({ label, value, detail }) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {label}
            </p>
            <p className="mt-2 text-xl font-bold tracking-tight text-slate-900">
                {value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{detail}</p>
        </div>
    );
}

export default function DashboardPage() {
    const { user } = useSession();
    const [finca, setFinca] = useState(null);
    const [lots, setLots] = useState([]);
    const [selectedLotId, setSelectedLotId] = useState("");
    const [indicators, setIndicators] = useState(null);
    const [error, setError] = useState("");
    const [indicatorError, setIndicatorError] = useState("");
    const [loading, setLoading] = useState(true);
    const [indicatorLoading, setIndicatorLoading] = useState(false);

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
            <main className="bg-cream/25 px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
                <div className="mx-auto max-w-7xl space-y-7">
                    <motion.section
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                            duration: 0.45,
                            ease: [0.22, 1, 0.36, 1],
                        }}
                        className="relative isolate overflow-hidden rounded-3xl bg-slate-900 px-6 py-7 text-white shadow-lg shadow-olive/10 sm:px-9 sm:py-9"
                    >
                        <div className="pointer-events-none absolute -right-16 -top-28 -z-10 size-80 rounded-full bg-light-green/15 blur-3xl" />
                        <div className="pointer-events-none absolute -bottom-36 right-1/3 -z-10 size-64 rounded-full bg-olive/25 blur-3xl" />
                        <div className="relative grid gap-6 md:grid-cols-[minmax(0,1fr)_13rem] md:items-center">
                            <div className="min-w-0 max-w-2xl">
                                <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-light-green">
                                    <span className="size-2 rounded-full bg-light-green" />
                                    {displayDate} · Panel de seguimiento
                                </p>
                                <h1 className="wrap-break-word text-3xl font-bold tracking-tight sm:text-4xl">
                                    Resumen de tu finca
                                </h1>
                                <p className="mt-3 max-w-xl text-sm leading-6 text-white/75 sm:text-base">
                                    Revisa el estado de tus lotes y mantén al día
                                    los registros de producción.
                                </p>
                                <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                                    <span className="font-semibold text-white">
                                        {finca?.nombre ?? "Cargando finca..."}
                                    </span>
                                    {finca?.zona_region && (
                                        <>
                                            <span className="hidden text-white/40 sm:inline">
                                                /
                                            </span>
                                            <span className="text-white/65">
                                                {finca.zona_region}
                                            </span>
                                        </>
                                    )}
                                </div>
                                <div className="mt-6 flex flex-wrap gap-3">
                                    <Link
                                        to="/registro-diario"
                                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-olive px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                                    >
                                        Registrar actividad
                                    </Link>
                                    <Link
                                        to="/lotes"
                                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/25 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                    >
                                        Gestionar lotes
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
                            className="rounded-2xl border border-slate-200 bg-white px-5 py-6 text-sm text-slate-600"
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
                                    label="Lotes activos"
                                    value={numberFormatter.format(activeLots.length)}
                                    detail="En operación actualmente"
                                    marker="LOTES"
                                />
                                <StatCard
                                    label="Población actual"
                                    value={numberFormatter.format(currentPopulation)}
                                    detail="Aves en lotes activos"
                                    marker="AVES"
                                />
                                <StatCard
                                    label="Lotes cerrados"
                                    value={numberFormatter.format(closedLots.length)}
                                    detail="Historial de producción"
                                    marker="HIST."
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
                                    transition={{ duration: 0.18, ease: "easeOut" }}
                                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/3 lg:col-span-3 sm:p-6"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                                Población por lote
                                            </h2>
                                            <p className="mt-1 text-sm text-slate-500">
                                                Aves registradas en cada lote activo
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-slate-700">
                                            {activeLots.length} activos
                                        </span>
                                    </div>

                                    {chartData.length > 0 ? (
                                        <div className="mt-5 h-64 min-w-0">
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
                                                        stroke="#e8eadf"
                                                    />
                                                    <XAxis
                                                        dataKey="name"
                                                        axisLine={false}
                                                        tickLine={false}
                                                        tick={{
                                                            fill: "#64748b",
                                                            fontSize: 12,
                                                        }}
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
                                                            compactNumberFormatter.format(
                                                                Number(value),
                                                            )
                                                        }
                                                        width={48}
                                                    />
                                                    <Tooltip
                                                        cursor={{
                                                            fill: "#f6f0d7",
                                                            fillOpacity: 0.45,
                                                        }}
                                                        formatter={(value) => [
                                                            `${numberFormatter.format(Number(value))} aves`,
                                                            "Población",
                                                        ]}
                                                        contentStyle={{
                                                            border: "1px solid #e2e8f0",
                                                            borderRadius: "12px",
                                                            boxShadow:
                                                                "0 8px 24px rgba(15, 23, 42, 0.08)",
                                                        }}
                                                    />
                                                    <Bar
                                                        dataKey="population"
                                                        fill="#89986D"
                                                        radius={[8, 8, 0, 0]}
                                                        maxBarSize={56}
                                                    />
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </div>
                                    ) : (
                                        <div className="mt-5 grid min-h-64 place-items-center rounded-xl bg-slate-50 px-6 text-center">
                                            <div>
                                                <p className="font-semibold text-slate-800">
                                                    Aún no hay lotes activos
                                                </p>
                                                <p className="mt-1 text-sm text-slate-500">
                                                    Crea o activa un lote para ver su
                                                    población aquí.
                                                </p>
                                                <Link
                                                    to="/lotes"
                                                    className="mt-4 inline-flex rounded-lg px-3 py-2 text-sm font-bold text-[#566545] underline underline-offset-4 hover:text-slate-900"
                                                >
                                                    Ir a lotes
                                                </Link>
                                            </div>
                                        </div>
                                    )}
                                </motion.article>

                                <motion.article
                                    variants={revealItem}
                                    whileHover={{ y: -2 }}
                                    transition={{ duration: 0.18, ease: "easeOut" }}
                                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/3 lg:col-span-2 sm:p-6"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                                Indicadores recientes
                                            </h2>
                                            <p className="mt-1 text-sm text-slate-500">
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
                                                className="max-w-36 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none transition focus:border-olive focus:ring-2 focus:ring-olive/20"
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
                                        <div className="mt-5 grid min-h-64 place-items-center rounded-xl bg-slate-50 px-6 text-center">
                                            <p className="text-sm leading-6 text-slate-600">
                                                Los indicadores aparecerán cuando
                                                haya un lote activo.
                                            </p>
                                        </div>
                                    ) : indicatorLoading ? (
                                        <p
                                            role="status"
                                            className="mt-5 grid min-h-64 place-items-center rounded-xl bg-slate-50 text-sm text-slate-500"
                                        >
                                            Consultando indicadores...
                                        </p>
                                    ) : indicatorError ? (
                                        <p
                                            role="alert"
                                            className="mt-5 grid min-h-64 place-items-center rounded-xl bg-red-50 px-5 text-center text-sm text-red-800"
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
                                                className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-[#566545] underline underline-offset-4 transition hover:text-slate-900"
                                            >
                                                Revisar desviaciones
                                                <span aria-hidden="true">→</span>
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
                                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/3 sm:p-6"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                                Evolución del peso
                                            </h2>
                                            <p className="mt-1 text-sm text-slate-500">
                                                Peso promedio registrado frente a la curva estándar
                                            </p>
                                        </div>
                                        {weightChartData.length > 0 && (
                                            <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-slate-700">
                                                Últimos {weightChartData.length} pesajes
                                            </span>
                                        )}
                                    </div>

                                    {activeLots.length === 0 ? (
                                        <div className="mt-5 grid min-h-64 place-items-center rounded-xl bg-slate-50 px-6 text-center">
                                            <p className="text-sm leading-6 text-slate-600">
                                                Activa un lote para consultar su evolución de peso.
                                            </p>
                                        </div>
                                    ) : indicatorLoading ? (
                                        <p
                                            role="status"
                                            className="mt-5 grid min-h-64 place-items-center rounded-xl bg-slate-50 text-sm text-slate-500"
                                        >
                                            Cargando historial de pesajes...
                                        </p>
                                    ) : indicatorError ? (
                                        <p
                                            role="alert"
                                            className="mt-5 grid min-h-64 place-items-center rounded-xl bg-red-50 px-5 text-center text-sm text-red-800"
                                        >
                                            No se pudo cargar el historial: {indicatorError}
                                        </p>
                                    ) : weightChartData.length === 0 ? (
                                        <div className="mt-5 grid min-h-64 place-items-center rounded-xl bg-slate-50 px-6 text-center">
                                            <div>
                                                <p className="font-semibold text-slate-800">
                                                    Aún no hay pesajes registrados
                                                </p>
                                                <p className="mt-1 text-sm text-slate-500">
                                                    Registra un pesaje semanal para iniciar la comparación con la curva estándar.
                                                </p>
                                                <Link
                                                    to="/pesajes"
                                                    state={{ lotId: selectedLotId }}
                                                    className="mt-4 inline-flex rounded-lg px-3 py-2 text-sm font-bold text-[#566545] underline underline-offset-4 hover:text-slate-900"
                                                >
                                                    Ir a pesajes
                                                </Link>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="mt-5 h-72 min-w-0">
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
                                                        tickFormatter={(value) => `${value} d`}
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
                                                            border: "1px solid #e2e8f0",
                                                            borderRadius: "12px",
                                                            boxShadow:
                                                                "0 8px 24px rgba(15, 23, 42, 0.08)",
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
                                                        stroke="#566545"
                                                        strokeWidth={2.5}
                                                        activeDot={{ r: 5 }}
                                                        dot={{ r: 3 }}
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
                                    duration: 0.4,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/3"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
                                    <div>
                                        <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                            Lotes recientes
                                        </h2>
                                        <p className="mt-1 text-sm text-slate-500">
                                            Consulta el estado y la población de tus
                                            últimos lotes.
                                        </p>
                                    </div>
                                    <Link
                                        to="/lotes"
                                        className="rounded-lg px-3 py-2 text-sm font-bold text-[#566545] transition hover:bg-cream hover:text-slate-900"
                                    >
                                        Ver todos
                                    </Link>
                                </div>

                                {recentLots.length === 0 ? (
                                    <div className="px-5 py-10 text-center sm:px-6">
                                        <p className="font-semibold text-slate-800">
                                            Todavía no hay lotes registrados
                                        </p>
                                        <p className="mt-1 text-sm text-slate-500">
                                            Crea el primer lote para iniciar el
                                            seguimiento de tu finca.
                                        </p>
                                        <Link
                                            to="/lotes"
                                            className="mt-4 inline-flex rounded-xl bg-[#566545] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#455237]"
                                        >
                                            Crear lote
                                        </Link>
                                    </div>
                                ) : (
                                    <ul className="divide-y divide-slate-100">
                                        {recentLots.map((lot) => (
                                            <li
                                                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                                                key={`${lot.finca_id}-${lot.lote_id}`}
                                            >
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cream text-xs font-bold text-[#566545]">
                                                        #{lot.lote_id}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="truncate font-bold text-slate-900">
                                                            Lote {lot.lote_id}
                                                            <span className="font-medium text-slate-500">
                                                                {" "}
                                                                · Galpón{" "}
                                                                {lot.galpon_id}
                                                            </span>
                                                        </p>
                                                        <p className="mt-1 text-xs text-slate-500">
                                                            Ingreso{" "}
                                                            {formatDate(lot.fecha_ingreso)}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between gap-4 sm:justify-end">
                                                    <span className="text-sm font-semibold text-slate-700">
                                                        {numberFormatter.format(
                                                            Number(lot.poblacion_actual ?? 0),
                                                        )}{" "}
                                                        aves
                                                    </span>
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                                                            lot.estado === "ACTIVO"
                                                                ? "bg-emerald-50 text-emerald-800"
                                                                : "bg-slate-100 text-slate-600"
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
                                                            className="text-sm font-bold text-[#566545] underline underline-offset-4 hover:text-slate-900"
                                                        >
                                                            Registrar
                                                        </Link>
                                                    )}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </motion.section>
                        </>
                    )}
                </div>
            </main>
        </>
    );
}
