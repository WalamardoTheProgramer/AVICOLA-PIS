import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
import FormDialog from "../components/FormDialog.jsx";
import MascotNote from "../components/MascotNote.jsx";
import PageLayout, {
    cardClassName,
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "../components/PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import { localDateValue } from "../utils/localDateValue.js";

export default function LotsPage() {
    const { user } = useSession();
    const [lots, setLots] = useState([]);
    const [houses, setHouses] = useState([]);
    const [geneticLines, setGeneticLines] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [lotToClose, setLotToClose] = useState(null);
    const [closingLotId, setClosingLotId] = useState(null);
    const [form, setForm] = useState({
        galpon_id: "",
        linea_id: "",
        fecha_ingreso: localDateValue(),
        edad_ingreso_dias: "0",
        poblacion_inicial: "",
    });

    useEffect(() => {
        let active = true;

        const requests = [
            api.lots(user.finca_id),
            ...(user.rol === "ADMINISTRADOR"
                ? [
                      api.galpones(user.finca_id),
                      api.geneticLines(user.finca_id),
                  ]
                : []),
        ];

        Promise.all(requests)
            .then(([lotResult, houseResult, lineResult]) => {
                if (!active) return;
                setLots(lotResult.data);
                setHouses(houseResult?.data ?? []);
                setGeneticLines(lineResult?.data ?? []);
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

    async function handleCreateLot(event) {
        event.preventDefault();
        setError("");
        setSuccess("");
        setSaving(true);
        try {
            const { data } = await api.createLot(user.finca_id, {
                galpon_id: Number(form.galpon_id),
                linea_id: Number(form.linea_id),
                fecha_ingreso: form.fecha_ingreso,
                edad_ingreso_dias: Number(form.edad_ingreso_dias),
                poblacion_inicial: Number(form.poblacion_inicial),
            });
            setLots((currentLots) => [data, ...currentLots]);
            setForm({
                galpon_id: "",
                linea_id: "",
                fecha_ingreso: localDateValue(),
                edad_ingreso_dias: "0",
                poblacion_inicial: "",
            });
            setSuccess("El lote se creó correctamente.");
            setCreateDialogOpen(false);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleCloseLot(lotId) {
        setError("");
        setSuccess("");
        setClosingLotId(lotId);
        try {
            await api.closeLot(user.finca_id, lotId);
            setLots((currentLots) =>
                currentLots.map((lot) =>
                    String(lot.lote_id) === String(lotId)
                        ? { ...lot, estado: "CERRADO" }
                        : lot,
                ),
            );
            setSuccess(`El lote ${lotId} se cerró correctamente.`);
            setLotToClose(null);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setClosingLotId(null);
        }
    }

    const activeLots = lots.filter((lot) => lot.estado === "ACTIVO");
    const closedLots = lots.filter((lot) => lot.estado === "CERRADO");
    const currentPopulation = activeLots.reduce(
        (total, lot) => total + Number(lot.poblacion_actual ?? 0),
        0,
    );

    return (
        <>
            <AppNavigation />
            <PageLayout
                eyebrow="Producción"
                title="Lotes de la finca"
                description="Consulta el estado de cada lote y administra su ciclo productivo."
                aside={
                    <MascotNote message="Cada lote tiene su propio seguimiento." />
                }
            >
                <section
                    aria-label="Resumen de lotes"
                    className="grid gap-4 sm:grid-cols-3"
                >
                    {[
                        {
                            label: "Lotes activos",
                            value: activeLots.length,
                            detail: "En operación",
                        },
                        {
                            label: "Aves actuales",
                            value: new Intl.NumberFormat("es-CO").format(
                                currentPopulation,
                            ),
                            detail: "En lotes activos",
                        },
                        {
                            label: "Lotes cerrados",
                            value: closedLots.length,
                            detail: "En el historial",
                        },
                    ].map((stat) => (
                        <article
                            key={stat.label}
                            className={`${cardClassName} p-5`}
                        >
                            <p className="text-sm font-semibold text-slate-500">
                                {stat.label}
                            </p>
                            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                                {stat.value}
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                                {stat.detail}
                            </p>
                        </article>
                    ))}
                </section>

                {error && !createDialogOpen && !lotToClose && (
                    <p
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        {error}
                    </p>
                )}
                {success && (
                    <p
                        role="status"
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                    >
                        {success}
                    </p>
                )}
                {loading && (
                    <p
                        role="status"
                        className={`${cardClassName} p-5 text-sm text-slate-600`}
                    >
                        Cargando lotes...
                    </p>
                )}

                {user.rol === "ADMINISTRADOR" && !loading && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-slate-600">
                            Consulta los lotes y su población actual. La creación está disponible para administradores.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setError("");
                                setCreateDialogOpen(true);
                            }}
                            className={primaryButtonClassName}
                        >
                            Crear lote
                        </button>
                    </div>
                )}
                {user.rol !== "ADMINISTRADOR" && !loading && (
                    <p className="text-sm text-slate-600">
                        Consulta los lotes y su población actual.
                    </p>
                )}

                <FormDialog
                    open={createDialogOpen}
                    onClose={() => {
                        if (!saving) setCreateDialogOpen(false);
                    }}
                    title="Crear lote"
                    description="Completa los datos de ingreso para iniciar su seguimiento productivo."
                >
                    <form
                        className="grid gap-5"
                        onSubmit={handleCreateLot}
                    >
                        {error && (
                            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                                No se pudo crear el lote: {error}
                            </p>
                        )}
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className={fieldLabelClassName}>
                                Galpón
                                <select
                                    className={inputClassName}
                                    required
                                    value={form.galpon_id}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            galpon_id: event.target.value,
                                        })
                                    }
                                >
                                    <option value="">Selecciona un galpón</option>
                                    {houses.map((house) => (
                                        <option
                                            key={house.galpon_id}
                                            value={house.galpon_id}
                                        >
                                            {house.codigo_galpon} (ID{" "}
                                            {house.galpon_id})
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className={fieldLabelClassName}>
                                Línea genética
                                <select
                                    className={inputClassName}
                                    required
                                    value={form.linea_id}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            linea_id: event.target.value,
                                        })
                                    }
                                >
                                    <option value="">Selecciona una línea</option>
                                    {geneticLines.map((line) => (
                                        <option
                                            key={line.linea_id}
                                            value={line.linea_id}
                                        >
                                            {line.nombre} (
                                            {line.tipo_produccion})
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className={fieldLabelClassName}>
                                Fecha de ingreso
                                <input
                                    className={inputClassName}
                                    type="date"
                                    required
                                    value={form.fecha_ingreso}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            fecha_ingreso: event.target.value,
                                        })
                                    }
                                />
                            </label>
                            <label className={fieldLabelClassName}>
                                Edad al ingreso (días)
                                <input
                                    className={inputClassName}
                                    type="number"
                                    min="0"
                                    step="1"
                                    required
                                    value={form.edad_ingreso_dias}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            edad_ingreso_dias: event.target.value,
                                        })
                                    }
                                />
                            </label>
                            <label className={fieldLabelClassName}>
                                Población inicial
                                <input
                                    className={inputClassName}
                                    type="number"
                                    min="1"
                                    step="1"
                                    required
                                    value={form.poblacion_inicial}
                                    onChange={(event) =>
                                        setForm({
                                            ...form,
                                            poblacion_inicial: event.target.value,
                                        })
                                    }
                                />
                            </label>
                        </div>
                        {(!houses.length || !geneticLines.length) && (
                            <p className="rounded-xl bg-cream/60 px-4 py-3 text-sm text-slate-700">
                                Se necesita al menos un galpón y una línea
                                genética registrados para crear lotes.
                            </p>
                        )}
                        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                            <button
                                className={secondaryButtonClassName}
                                type="button"
                                disabled={saving}
                                onClick={() => setCreateDialogOpen(false)}
                            >
                                Cancelar
                            </button>
                            <button
                                className={primaryButtonClassName}
                                type="submit"
                                disabled={saving || !houses.length || !geneticLines.length}
                            >
                                {saving ? "Guardando..." : "Guardar lote"}
                            </button>
                        </div>
                    </form>
                </FormDialog>

                {!loading && !error && lots.length === 0 && (
                    <div className={`${cardClassName} p-8 text-center`}>
                        <h2 className="text-lg font-bold text-slate-900">
                            Aún no hay lotes registrados
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                            {user.rol === "ADMINISTRADOR"
                                ? "Usa «Crear lote» para iniciar el seguimiento productivo."
                                : "Un administrador de la finca podrá crear el primer lote."}
                        </p>
                    </div>
                )}

                {!loading && lots.length > 0 && (
                    <section aria-labelledby="lots-heading">
                        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <h2
                                    id="lots-heading"
                                    className="text-xl font-bold text-slate-900"
                                >
                                    Todos los lotes
                                </h2>
                                <p className="mt-1 text-sm text-slate-600">
                                    {lots.length}{" "}
                                    {lots.length === 1
                                        ? "lote registrado"
                                        : "lotes registrados"}
                                </p>
                            </div>
                        </div>
                        <ul className="grid gap-4 lg:grid-cols-2">
                            {lots.map((lot) => (
                                <li
                                    className={`${cardClassName} p-5 sm:p-6`}
                                    key={`${lot.finca_id}-${lot.lote_id}`}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-xs font-bold uppercase tracking-wide text-[#566545]">
                                                Lote {lot.lote_id}
                                            </p>
                                            <h3 className="mt-1 text-lg font-bold text-slate-900">
                                                Galpón {lot.galpon_id}
                                            </h3>
                                        </div>
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                                                lot.estado === "ACTIVO"
                                                    ? "bg-emerald-50 text-emerald-900"
                                                    : "bg-slate-100 text-slate-700"
                                            }`}
                                        >
                                            {lot.estado === "ACTIVO"
                                                ? "Activo"
                                                : "Cerrado"}
                                        </span>
                                    </div>
                                    <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                                        <div>
                                            <dt className="text-xs font-medium text-slate-500">
                                                Población actual
                                            </dt>
                                            <dd className="mt-1 font-semibold text-slate-900">
                                                {new Intl.NumberFormat(
                                                    "es-CO",
                                                ).format(
                                                    Number(
                                                        lot.poblacion_actual ??
                                                            0,
                                                    ),
                                                )}{" "}
                                                aves
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs font-medium text-slate-500">
                                                Ingreso
                                            </dt>
                                            <dd className="mt-1 font-semibold text-slate-900">
                                                {lot.fecha_ingreso}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs font-medium text-slate-500">
                                                Población inicial
                                            </dt>
                                            <dd className="mt-1 font-semibold text-slate-900">
                                                {new Intl.NumberFormat(
                                                    "es-CO",
                                                ).format(
                                                    Number(
                                                        lot.poblacion_inicial ??
                                                            0,
                                                    ),
                                                )}{" "}
                                                aves
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs font-medium text-slate-500">
                                                Edad al ingreso
                                            </dt>
                                            <dd className="mt-1 font-semibold text-slate-900">
                                                {lot.edad_ingreso_dias} días
                                            </dd>
                                        </div>
                                    </dl>
                                    {lot.estado === "ACTIVO" && (
                                        <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-4">
                                            <Link
                                                className={primaryButtonClassName}
                                                to="/registro-diario"
                                                state={{
                                                    lotId: lot.lote_id,
                                                }}
                                            >
                                                Registrar actividad
                                            </Link>
                                            {user.rol === "ADMINISTRADOR" && (
                                                <button
                                                    className={
                                                        secondaryButtonClassName
                                                    }
                                                    type="button"
                                                    disabled={
                                                        closingLotId ===
                                                        lot.lote_id
                                                    }
                                                    onClick={() => {
                                                        setError("");
                                                        setLotToClose(lot);
                                                    }}
                                                >
                                                    {closingLotId === lot.lote_id
                                                        ? "Cerrando..."
                                                        : "Cerrar lote"}
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
                <FormDialog
                    open={Boolean(lotToClose)}
                    onClose={() => {
                        if (closingLotId === null) setLotToClose(null);
                    }}
                    title="Cerrar lote"
                    description={
                        lotToClose
                            ? `¿Deseas cerrar el lote ${lotToClose.lote_id}? Podrás seguir consultando su historial, pero ya no aparecerá entre los lotes activos.`
                            : ""
                    }
                >
                    {error && (
                        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                            No se pudo cerrar el lote: {error}
                        </p>
                    )}
                    <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            className={secondaryButtonClassName}
                            onClick={() => setLotToClose(null)}
                            disabled={closingLotId !== null}
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                            onClick={() => lotToClose && handleCloseLot(lotToClose.lote_id)}
                            disabled={closingLotId !== null}
                        >
                            {closingLotId !== null ? "Cerrando..." : "Confirmar cierre"}
                        </button>
                    </div>
                </FormDialog>
            </PageLayout>
        </>
    );
}
