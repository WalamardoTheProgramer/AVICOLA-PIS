import { useEffect, useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";
import FormDialog from "../components/FormDialog.jsx";
import LotList from "../components/LotList.jsx";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "../components/LoadingSkeleton.jsx";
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
import { useToast } from "../context/ToastContext.jsx";

export default function LotsPage() {
    const { user } = useSession();
    const { showToast } = useToast();
    const [lots, setLots] = useState([]);
    const [houses, setHouses] = useState([]);
    const [geneticLines, setGeneticLines] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");
    const [retryKey, setRetryKey] = useState(0);
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [createFormDirty, setCreateFormDirty] = useState(false);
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
        setLoading(true);
        setPageError("");

        const requests = [
            api.lots(user.finca_id),
            ...(user.rol === "ADMINISTRADOR"
                ? [api.galpones(user.finca_id), api.geneticLines(user.finca_id)]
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
                if (active) setPageError(requestError.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [retryKey, user.finca_id, user.rol]);

    function updateCreateForm(field, value) {
        setForm((current) => ({ ...current, [field]: value }));
        setCreateFormDirty(true);
    }

    async function handleCreateLot(event) {
        event.preventDefault();
        setFormError("");
        setSaving(true);
        try {
            const { data } = await api.createLot(user.finca_id, {
                galpon_id: Number(form.galpon_id),
                linea_id: form.linea_id,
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
            setCreateFormDirty(false);
            showToast("El lote se creó correctamente.");
            setCreateDialogOpen(false);
        } catch (requestError) {
            setFormError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleCloseLot(lotId) {
        setFormError("");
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
            showToast(`El lote ${lotId} se cerró correctamente.`);
            setLotToClose(null);
        } catch (requestError) {
            setFormError(requestError.message);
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
                {loading ? (
                    <SkeletonStatus
                        label="Cargando resumen de lotes"
                        className="grid gap-4 sm:grid-cols-3"
                    >
                        {[0, 1, 2].map((item) => (
                            <article
                                key={item}
                                className={`${cardClassName} p-5`}
                            >
                                <SkeletonBlock className="h-4 w-28" />
                                <SkeletonBlock className="mt-4 h-9 w-20" />
                                <SkeletonBlock className="mt-2 h-4 w-32" />
                            </article>
                        ))}
                    </SkeletonStatus>
                ) : (
                    !pageError && (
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
                                    value: new Intl.NumberFormat(
                                        "es-CO",
                                    ).format(currentPopulation),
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
                    )
                )}

                {pageError && (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        <span>
                            No se pudieron cargar los lotes: {pageError}
                        </span>
                        <RetryButton
                            onClick={() =>
                                setRetryKey((current) => current + 1)
                            }
                        />
                    </div>
                )}
                {loading && (
                    <SkeletonStatus
                        label="Cargando tarjetas de lotes"
                        className="grid gap-4 lg:grid-cols-2"
                    >
                        {[0, 1, 2, 3].map((item) => (
                            <article
                                key={item}
                                className={`${cardClassName} p-5 sm:p-6`}
                            >
                                <SkeletonBlock className="h-4 w-24" />
                                <SkeletonBlock className="mt-2 h-6 w-40" />
                                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                                    <SkeletonBlock className="h-12 w-full" />
                                    <SkeletonBlock className="h-12 w-full" />
                                    <SkeletonBlock className="h-12 w-full" />
                                    <SkeletonBlock className="h-12 w-full" />
                                </div>
                            </article>
                        ))}
                    </SkeletonStatus>
                )}

                {user.rol === "ADMINISTRADOR" && !loading && !pageError && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-slate-600">
                            Consulta los lotes y su población actual. La
                            creación está disponible para administradores.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setFormError("");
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
                    hasUnsavedChanges={createFormDirty && !saving}
                    onClose={() => {
                        if (!saving) {
                            setFormError("");
                            setCreateDialogOpen(false);
                        }
                    }}
                    title="Crear lote"
                    description="Completa los datos de ingreso para iniciar su seguimiento productivo."
                >
                    <form className="grid gap-5" onSubmit={handleCreateLot}>
                        {formError && (
                            <p
                                role="alert"
                                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                            >
                                No se pudo crear el lote: {formError}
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
                                        updateCreateForm(
                                            "galpon_id",
                                            event.target.value,
                                        )
                                    }
                                >
                                    <option value="">
                                        Selecciona un galpón
                                    </option>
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
                                        updateCreateForm(
                                            "linea_id",
                                            event.target.value,
                                        )
                                    }
                                >
                                    <option value="">
                                        Selecciona una línea
                                    </option>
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
                                        updateCreateForm(
                                            "fecha_ingreso",
                                            event.target.value,
                                        )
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
                                        updateCreateForm(
                                            "edad_ingreso_dias",
                                            event.target.value,
                                        )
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
                                        updateCreateForm(
                                            "poblacion_inicial",
                                            event.target.value,
                                        )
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
                                data-dialog-close
                                disabled={saving}
                                onClick={() => {
                                    setFormError("");
                                    setCreateDialogOpen(false);
                                }}
                            >
                                Cancelar
                            </button>
                            <button
                                className={primaryButtonClassName}
                                type="submit"
                                disabled={
                                    saving ||
                                    !houses.length ||
                                    !geneticLines.length
                                }
                            >
                                {saving ? "Guardando..." : "Guardar lote"}
                            </button>
                        </div>
                    </form>
                </FormDialog>

                {!loading && !pageError && lots.length === 0 && (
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
                    <LotList
                        lots={lots}
                        role={user.rol}
                        closingLotId={closingLotId}
                        onCloseLot={(lot) => {
                            setFormError("");
                            setLotToClose(lot);
                        }}
                    />
                )}
                <FormDialog
                    open={Boolean(lotToClose)}
                    onClose={() => {
                        if (closingLotId === null) {
                            setFormError("");
                            setLotToClose(null);
                        }
                    }}
                    title="Cerrar lote"
                    description={
                        lotToClose
                            ? `¿Deseas cerrar el lote ${lotToClose.lote_id}? Podrás seguir consultando su historial, pero ya no aparecerá entre los lotes activos.`
                            : ""
                    }
                >
                    {formError && (
                        <p
                            role="alert"
                            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                        >
                            No se pudo cerrar el lote: {formError}
                        </p>
                    )}
                    <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            className={secondaryButtonClassName}
                            onClick={() => {
                                setFormError("");
                                setLotToClose(null);
                            }}
                            disabled={closingLotId !== null}
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                            onClick={() =>
                                lotToClose && handleCloseLot(lotToClose.lote_id)
                            }
                            disabled={closingLotId !== null}
                        >
                            {closingLotId !== null
                                ? "Cerrando..."
                                : "Confirmar cierre"}
                        </button>
                    </div>
                </FormDialog>
            </PageLayout>
        </>
    );
}
