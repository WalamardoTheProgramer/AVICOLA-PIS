import { useEffect, useState } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { motion } from "motion/react";
import { Link } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
import {
    AdminAlertsPanel,
    WorkerHomePanel,
} from "../components/DashboardRolePanels.jsx";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "../components/LoadingSkeleton.jsx";
import MascotGreeting from "../components/MascotGreeting.jsx";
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
    timeZone: "UTC",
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

function formatDate(value) {
    if (!value) return "Sin registros";
    return dateFormatter.format(new Date(`${value}T00:00:00Z`));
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
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cream text-xs font-bold tracking-wide text-olive-dark">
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

export default function DashboardPage() {
    const { user } = useSession();
    const [finca, setFinca] = useState(null);
    const [lots, setLots] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [retryKey, setRetryKey] = useState(0);
    const [rolePanelLoading, setRolePanelLoading] = useState(true);
    const [rolePanelError, setRolePanelError] = useState("");
    const [pendingDailyLots, setPendingDailyLots] = useState([]);
    const [assignedPlans, setAssignedPlans] = useState([]);
    const [productionAlerts, setProductionAlerts] = useState([]);

    useEffect(() => {
        const controller = new AbortController();
        let active = true;
        setLoading(true);
        setError("");

        async function loadDashboard() {
            try {
                const [fincaResult, lotsResult] = await Promise.all([
                    api.finca({ signal: controller.signal }),
                    api.lots(user.finca_id, { signal: controller.signal }),
                ]);

                if (!active) return;

                setFinca(fincaResult.data);
                setLots(lotsResult.data);
            } catch (requestError) {
                if (active && requestError.name !== "AbortError") {
                    setError(requestError.message);
                }
            } finally {
                if (active && !controller.signal.aborted) setLoading(false);
            }
        }

        loadDashboard();
        return () => {
            active = false;
            controller.abort();
        };
    }, [retryKey, user.finca_id]);

    useEffect(() => {
        if (loading || error) return undefined;

        const controller = new AbortController();
        let active = true;
        const activeLots = lots.filter((lot) => lot.estado === "ACTIVO");
        const todayValue = localDateValue();
        setRolePanelLoading(true);
        setRolePanelError("");

        async function loadRolePanels() {
            try {
                if (user.rol === "TRABAJADOR") {
                    const [planResult, ...recordResults] = await Promise.all([
                        api.actionPlans(user.finca_id, {
                            signal: controller.signal,
                        }),
                        ...activeLots.map((lot) =>
                            api.dailyRecords(
                                user.finca_id,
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
                        activeLots.filter(
                            (_lot, index) =>
                                !recordResults[index].data.some(
                                    (record) => record.fecha === todayValue,
                                ),
                        ),
                    );
                } else {
                    const results = await Promise.all(
                        activeLots.map((lot) =>
                            api.deviations(
                                user.finca_id,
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
                                lote_id: activeLots[index].lote_id,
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
    }, [error, loading, lots, user.finca_id, user.rol, user.usuario_id]);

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
                                    {user.rol === "TRABAJADOR"
                                        ? "Tu jornada de hoy"
                                        : "Resumen de tu finca"}
                                </h1>
                                <p className="mt-3 max-w-xl text-sm leading-6 text-white/75 sm:text-base">
                                    {user.rol === "TRABAJADOR"
                                        ? "Consulta tus cargas pendientes y las tareas asignadas."
                                        : "Revisa las alertas de producción y el estado de tus lotes."}
                                </p>
                                <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                                    {loading ? (
                                        <span
                                            aria-hidden="true"
                                            className="inline-block h-5 w-36 animate-pulse rounded bg-white/20"
                                        />
                                    ) : (
                                        <span className="font-semibold text-white">
                                            {finca?.nombre}
                                        </span>
                                    )}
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
                            </div>
                            <MascotGreeting name={firstName} />
                        </div>
                    </motion.section>

                    {error && (
                        <div
                            role="alert"
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-800"
                        >
                            <span>
                                No se pudo cargar el resumen de la finca:{" "}
                                {error}
                            </span>
                            <RetryButton
                                onClick={() =>
                                    setRetryKey((current) => current + 1)
                                }
                            />
                        </div>
                    )}

                    {loading ? (
                        <SkeletonStatus
                            label="Cargando resumen de la finca"
                            className="space-y-5"
                        >
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {[0, 1, 2].map((item) => (
                                    <article
                                        key={item}
                                        className="rounded-2xl border border-slate-200 bg-white p-5"
                                    >
                                        <SkeletonBlock className="h-4 w-28" />
                                        <SkeletonBlock className="mt-5 h-9 w-24" />
                                        <SkeletonBlock className="mt-2 h-4 w-40" />
                                    </article>
                                ))}
                            </div>
                            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                                <SkeletonBlock className="h-6 w-44" />
                                <SkeletonBlock className="mt-5 h-64 w-full" />
                            </section>
                            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                                <SkeletonBlock className="h-6 w-36" />
                                <div className="mt-5 space-y-4">
                                    {[0, 1, 2].map((item) => (
                                        <SkeletonBlock
                                            key={item}
                                            className="h-12 w-full"
                                        />
                                    ))}
                                </div>
                            </section>
                        </SkeletonStatus>
                    ) : error ? null : user.rol === "TRABAJADOR" ? (
                        <WorkerHomePanel
                            pendingLots={pendingDailyLots}
                            assignedPlans={assignedPlans}
                            loading={rolePanelLoading}
                            error={rolePanelError}
                        />
                    ) : (
                        <>
                            <AdminAlertsPanel
                                alerts={productionAlerts}
                                loading={rolePanelLoading}
                                error={rolePanelError}
                            />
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
                                    value={numberFormatter.format(
                                        activeLots.length,
                                    )}
                                    detail="En operación actualmente"
                                    marker="LOTES"
                                />
                                <StatCard
                                    label="Población actual"
                                    value={numberFormatter.format(
                                        currentPopulation,
                                    )}
                                    detail="Aves en lotes activos"
                                    marker="AVES"
                                />
                                <StatCard
                                    label="Lotes cerrados"
                                    value={numberFormatter.format(
                                        closedLots.length,
                                    )}
                                    detail="Historial de producción"
                                    marker="HIST."
                                />
                            </motion.section>

                            <motion.section
                                variants={staggerItems}
                                initial="hidden"
                                whileInView="visible"
                                viewport={{ once: true, amount: 0.12 }}
                                className="grid gap-5"
                            >
                                <motion.article
                                    variants={revealItem}
                                    whileHover={{ y: -2 }}
                                    transition={{
                                        duration: 0.18,
                                        ease: "easeOut",
                                    }}
                                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/3 sm:p-6"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                                Población por lote
                                            </h2>
                                            <p className="mt-1 text-sm text-slate-500">
                                                Aves registradas en cada lote
                                                activo
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-slate-700">
                                            {activeLots.length} activos
                                        </span>
                                    </div>

                                    {chartData.length > 0 ? (
                                        <div className="mt-5 h-64 min-w-0">
                                            <ResponsiveContainer
                                                width="100%"
                                                height="100%"
                                            >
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
                                                        tickFormatter={(
                                                            value,
                                                        ) =>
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
                                                            borderRadius:
                                                                "12px",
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
                                                    Crea o activa un lote para
                                                    ver su población aquí.
                                                </p>
                                                <Link
                                                    to="/lotes"
                                                    className="mt-4 inline-flex rounded-lg px-3 py-2 text-sm font-bold text-olive-dark underline underline-offset-4 hover:text-slate-900"
                                                >
                                                    Ir a lotes
                                                </Link>
                                            </div>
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
                                            Consulta el estado y la población de
                                            tus últimos lotes.
                                        </p>
                                    </div>
                                    <Link
                                        to="/lotes"
                                        className="rounded-lg px-3 py-2 text-sm font-bold text-olive-dark transition hover:bg-cream hover:text-slate-900"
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
                                            className="mt-4 inline-flex rounded-xl bg-olive-dark px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#455237]"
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
                                                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cream text-xs font-bold text-olive-dark">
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
                                                            {formatDate(
                                                                lot.fecha_ingreso,
                                                            )}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between gap-4 sm:justify-end">
                                                    <span className="text-sm font-semibold text-slate-700">
                                                        {numberFormatter.format(
                                                            Number(
                                                                lot.poblacion_actual ??
                                                                    0,
                                                            ),
                                                        )}{" "}
                                                        aves
                                                    </span>
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                                                            lot.estado ===
                                                            "ACTIVO"
                                                                ? "bg-emerald-50 text-emerald-800"
                                                                : "bg-slate-100 text-slate-600"
                                                        }`}
                                                    >
                                                        {lot.estado === "ACTIVO"
                                                            ? "Activo"
                                                            : "Cerrado"}
                                                    </span>
                                                    {lot.estado ===
                                                        "ACTIVO" && (
                                                        <Link
                                                            to={{
                                                                pathname:
                                                                    "/registro-diario",
                                                                search: `?lote=${encodeURIComponent(lot.lote_id)}`,
                                                            }}
                                                            className="text-sm font-bold text-olive-dark underline underline-offset-4 hover:text-slate-900"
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
