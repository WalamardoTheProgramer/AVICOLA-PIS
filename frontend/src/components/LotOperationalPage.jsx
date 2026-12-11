import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AppNavigation from "./AppNavigation.jsx";
import FormDialog from "./FormDialog.jsx";
import RecordMascotNote from "./RecordMascotNote.jsx";
import RecordSectionTabs from "./RecordSectionTabs.jsx";
import PageLayout, {
    cardClassName,
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "./PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import { localDateValue } from "../utils/localDateValue.js";

function emptyForm(mode) {
    if (mode === "weighings") {
        return {
            fecha: localDateValue(),
            edad_lote_dias: "",
            aves_muestreadas: "",
            peso_promedio_g: "",
            uniformidad_pct: "",
        };
    }
    return {
        fecha: localDateValue(),
        tipo_evento: "VACUNA",
        descripcion: "",
        observacion: "",
    };
}

export default function LotOperationalPage({ mode }) {
    const { user } = useSession();
    const location = useLocation();
    const isWeighing = mode === "weighings";
    const [lots, setLots] = useState([]);
    const [lotId, setLotId] = useState(() =>
        location.state?.lotId == null ? "" : String(location.state.lotId),
    );
    const [records, setRecords] = useState([]);
    const [form, setForm] = useState(() => emptyForm(mode));
    const [loading, setLoading] = useState(true);
    const [loadingRecords, setLoadingRecords] = useState(false);
    const [saving, setSaving] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const selectedLot = lots.find(
        (lot) => String(lot.lote_id) === String(lotId),
    );

    useEffect(() => {
        let active = true;
        api.lots(user.finca_id)
            .then(({ data }) => {
                const activeLots = data.filter(
                    (lot) => lot.estado === "ACTIVO",
                );
                if (active) {
                    setLots(activeLots);
                    setLotId((currentLotId) =>
                        activeLots.some(
                            (lot) => String(lot.lote_id) === currentLotId,
                        )
                            ? currentLotId
                            : String(activeLots[0]?.lote_id ?? ""),
                    );
                }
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

    useEffect(() => {
        if (!lotId) {
            setRecords([]);
            setLoadingRecords(false);
            return undefined;
        }

        let active = true;
        setError("");
        setLoadingRecords(true);
        const loadRecords = isWeighing ? api.weighings : api.events;
        loadRecords(user.finca_id, Number(lotId))
            .then(({ data }) => {
                if (active) setRecords(data);
            })
            .catch((requestError) => {
                if (active) setError(requestError.message);
            })
            .finally(() => {
                if (active) setLoadingRecords(false);
            });

        return () => {
            active = false;
        };
    }, [isWeighing, lotId, user.finca_id]);

    function updateField(event) {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSuccess("");
        if (
            isWeighing &&
            selectedLot &&
            Number(form.aves_muestreadas) >
                Number(selectedLot.poblacion_inicial)
        ) {
            setError("La muestra no puede superar la población inicial del lote.");
            return;
        }
        setSaving(true);

        const payload = isWeighing
            ? {
                  ...form,
                  edad_lote_dias: Number(form.edad_lote_dias),
                  aves_muestreadas: Number(form.aves_muestreadas),
                  peso_promedio_g: Number(form.peso_promedio_g),
                  uniformidad_pct:
                      form.uniformidad_pct === ""
                          ? null
                          : Number(form.uniformidad_pct),
              }
            : {
                  ...form,
                  descripcion: form.descripcion.trim(),
                  observacion: form.observacion.trim() || null,
              };

        try {
            const createRecord = isWeighing
                ? api.createWeighing
                : api.createEvent;
            const { data } = await createRecord(
                user.finca_id,
                Number(lotId),
                payload,
            );
            setRecords((current) => [data, ...current]);
            setForm(emptyForm(mode));
            setSuccess(
                isWeighing
                    ? "Pesaje guardado correctamente."
                    : "Evento guardado correctamente.",
            );
            setDialogOpen(false);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    const title = isWeighing ? "Pesajes semanales" : "Eventos sanitarios";
    const description = isWeighing
        ? "Registra el muestreo semanal para seguir el crecimiento y la uniformidad del lote."
        : "Documenta vacunas, tratamientos y otros eventos sanitarios del lote.";

    return (
        <>
            <AppNavigation />
            <PageLayout
                compactTop
                eyebrow={isWeighing ? "Seguimiento productivo" : "Sanidad"}
                title={title}
                description={description}
                aside={<RecordMascotNote />}
            >
                <RecordSectionTabs />
                {error && !dialogOpen && (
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
                {!loading && lots.length === 0 && (
                    <section className={`${cardClassName} p-8 text-center`}>
                        <h2 className="text-lg font-bold text-slate-900">
                            No hay lotes activos
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                            Debe existir un lote activo para guardar{" "}
                            {isWeighing ? "un pesaje" : "un evento sanitario"}.
                        </p>
                        <Link
                            to="/lotes"
                            className={`${primaryButtonClassName} mt-5`}
                        >
                            Ver lotes
                        </Link>
                    </section>
                )}
                {!loading && lots.length > 0 && (
                    <div className="space-y-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                            <label className={`${fieldLabelClassName} sm:max-w-xs`}>
                                Consultar lote
                                <select
                                    className={inputClassName}
                                    value={lotId}
                                    onChange={(event) => {
                                        setRecords([]);
                                        setLoadingRecords(true);
                                        setError("");
                                        setLotId(event.target.value);
                                    }}
                                >
                                    {lots.map((lot) => (
                                        <option key={`${lot.finca_id}-${lot.lote_id}`} value={lot.lote_id}>
                                            Lote {lot.lote_id} · Galpón {lot.galpon_id}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <button
                                type="button"
                                className={primaryButtonClassName}
                                onClick={() => {
                                    setError("");
                                    setForm(emptyForm(mode));
                                    setDialogOpen(true);
                                }}
                            >
                                {isWeighing ? "Registrar pesaje" : "Registrar evento"}
                            </button>
                        </div>

                        <FormDialog
                            open={dialogOpen}
                            onClose={() => {
                                if (!saving) setDialogOpen(false);
                            }}
                            title={isWeighing ? "Registrar pesaje" : "Registrar evento sanitario"}
                            description={description}
                        >
                        <form
                            className="grid content-start gap-5"
                            onSubmit={handleSubmit}
                        >
                            <div>
                                <p className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                                    Lote {selectedLot?.lote_id} · Galpón {selectedLot?.galpon_id}
                                </p>
                                {error && (
                                    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                                        No se pudo guardar: {error}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className={fieldLabelClassName}>
                                    Fecha
                                    <input
                                        className={inputClassName}
                                        name="fecha"
                                        type="date"
                                        value={form.fecha}
                                        onChange={updateField}
                                        required
                                    />
                                </label>
                                {isWeighing ? (
                                    <>
                                        <label className={fieldLabelClassName}>
                                            Edad del lote (días)
                                            <input
                                                className={inputClassName}
                                                name="edad_lote_dias"
                                                type="number"
                                                min="0"
                                                value={form.edad_lote_dias}
                                                onChange={updateField}
                                                required
                                            />
                                        </label>
                                        <label className={fieldLabelClassName}>
                                            Aves muestreadas
                                            <input
                                                className={inputClassName}
                                                name="aves_muestreadas"
                                                type="number"
                                                min="1"
                                                max={selectedLot?.poblacion_inicial}
                                                step="1"
                                                value={form.aves_muestreadas}
                                                onChange={updateField}
                                                required
                                            />
                                        </label>
                                        <label className={fieldLabelClassName}>
                                            Peso promedio (g)
                                            <input
                                                className={inputClassName}
                                                name="peso_promedio_g"
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                value={form.peso_promedio_g}
                                                onChange={updateField}
                                                required
                                            />
                                        </label>
                                        <label className={fieldLabelClassName}>
                                            Uniformidad (%) · opcional
                                            <input
                                                className={inputClassName}
                                                name="uniformidad_pct"
                                                type="number"
                                                min="0"
                                                max="100"
                                                step="0.01"
                                                value={form.uniformidad_pct}
                                                onChange={updateField}
                                            />
                                        </label>
                                    </>
                                ) : (
                                    <>
                                        <label className={fieldLabelClassName}>
                                            Tipo de evento
                                            <select
                                                className={inputClassName}
                                                name="tipo_evento"
                                                value={form.tipo_evento}
                                                onChange={updateField}
                                            >
                                                <option value="VACUNA">
                                                    Vacuna
                                                </option>
                                                <option value="TRATAMIENTO">
                                                    Tratamiento
                                                </option>
                                                <option value="VITAMINAS">
                                                    Vitaminas
                                                </option>
                                                <option value="FALLA_OPERATIVA">
                                                    Falla operativa
                                                </option>
                                            </select>
                                        </label>
                                        <label
                                            className={`${fieldLabelClassName} sm:col-span-2`}
                                        >
                                            Descripción
                                            <input
                                                className={inputClassName}
                                                name="descripcion"
                                                maxLength="150"
                                                value={form.descripcion}
                                                onChange={updateField}
                                                required
                                            />
                                        </label>
                                        <label
                                            className={`${fieldLabelClassName} sm:col-span-2`}
                                        >
                                            Observación · opcional
                                            <textarea
                                                className={`${inputClassName} resize-y`}
                                                name="observacion"
                                                value={form.observacion}
                                                onChange={updateField}
                                                rows="3"
                                            />
                                        </label>
                                    </>
                                )}
                            </div>
                            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                                <button
                                    className={secondaryButtonClassName}
                                    type="button"
                                    disabled={saving}
                                    onClick={() => setDialogOpen(false)}
                                >
                                    Cancelar
                                </button>
                                <button
                                    className={primaryButtonClassName}
                                    type="submit"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Guardando..."
                                        : isWeighing
                                          ? "Guardar pesaje"
                                          : "Guardar evento"}
                                </button>
                            </div>
                        </form>
                        </FormDialog>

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
                            {loadingRecords ? (
                                <p
                                    role="status"
                                    className="mt-5 rounded-xl bg-cream/40 p-4 text-sm text-slate-600"
                                >
                                    Cargando historial...
                                </p>
                            ) : records.length === 0 ? (
                                <p className="mt-5 rounded-xl bg-cream/40 p-4 text-sm text-slate-600">
                                    No hay registros para este lote.
                                </p>
                            ) : (
                                <ol className="mt-5 space-y-3">
                                    {records.map((record) => (
                                        <li
                                            className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                                            key={
                                                isWeighing
                                                    ? record.pesaje_id
                                                    : record.evento_id
                                            }
                                        >
                                            <p className="text-xs font-semibold text-slate-500">
                                                {record.fecha}
                                            </p>
                                            {isWeighing ? (
                                                <div className="mt-1">
                                                    <p className="font-bold text-slate-900">
                                                        {record.peso_promedio_g}{" "}
                                                        g
                                                    </p>
                                                    <p className="mt-1 text-sm text-slate-600">
                                                        {record.aves_muestreadas}{" "}
                                                        aves muestreadas
                                                        {record.uniformidad_pct !=
                                                            null &&
                                                            ` · Uniformidad ${record.uniformidad_pct}%`}
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="mt-1">
                                                    <p className="font-bold text-slate-900">
                                                        {record.tipo_evento}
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
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </section>
                    </div>
                )}
            </PageLayout>
        </>
    );
}
