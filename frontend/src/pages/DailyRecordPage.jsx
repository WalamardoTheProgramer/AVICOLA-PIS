import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
import FormDialog from "../components/FormDialog.jsx";
import RecordMascotNote from "../components/RecordMascotNote.jsx";
import RecordSectionTabs from "../components/RecordSectionTabs.jsx";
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

const fieldsetClassName = `${cardClassName} grid gap-4 p-5 sm:p-6`;

export default function DailyRecordPage() {
    const { user } = useSession();
    const location = useLocation();
    const [lots, setLots] = useState([]);
    const [lotId, setLotId] = useState(() =>
        location.state?.lotId == null
            ? ""
            : String(location.state.lotId),
    );
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [dailyRecords, setDailyRecords] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [form, setForm] = useState({
        fecha: localDateValue(),
        edad_lote_dias: "",
        mortalidad_dia: "0",
        descarte_dia: "0",
        causa_baja_principal: "",
        lote_alimento_id: "",
        alimento_servido_kg: "",
        agua_consumida_lt: "",
        huevos_totales: "0",
        huevos_rotos_sucios: "0",
        estado_cama: "SECA",
        manejo_cortinas: "SEMIABIERTAS",
        signos_observados: "",
        nota_galponero: "",
    });

    useEffect(() => {
        let active = true;
        api.lots(user.finca_id)
            .then(({ data }) => {
                if (active) {
                    const activeLots = data.filter(
                        (lot) => lot.estado === "ACTIVO",
                    );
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
            setDailyRecords([]);
            setHistoryLoading(false);
            return undefined;
        }

        let active = true;
        setHistoryLoading(true);
        setHistoryError("");
        api.dailyRecords(user.finca_id, Number(lotId))
            .then(({ data }) => {
                if (active) setDailyRecords(data);
            })
            .catch((requestError) => {
                if (active) setHistoryError(requestError.message);
            })
            .finally(() => {
                if (active) setHistoryLoading(false);
            });

        return () => {
            active = false;
        };
    }, [lotId, user.finca_id]);

    function updateField(event) {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSuccess("");

        if (
            selectedLot &&
            Number(form.mortalidad_dia) + Number(form.descarte_dia) >
                Number(selectedLot.poblacion_actual)
        ) {
            setError("La mortalidad y los descartes no pueden superar la población actual del lote.");
            return;
        }
        if (Number(form.huevos_rotos_sucios) > Number(form.huevos_totales)) {
            setError("Los huevos rotos o sucios no pueden superar el total de huevos.");
            return;
        }

        setSubmitting(true);

        const record = {
            ...form,
            edad_lote_dias: Number(form.edad_lote_dias),
            mortalidad_dia: Number(form.mortalidad_dia),
            descarte_dia: Number(form.descarte_dia),
            alimento_servido_kg: Number(form.alimento_servido_kg),
            agua_consumida_lt:
                form.agua_consumida_lt === ""
                    ? null
                    : Number(form.agua_consumida_lt),
            huevos_totales: Number(form.huevos_totales),
            huevos_rotos_sucios: Number(form.huevos_rotos_sucios),
            causa_baja_principal: form.causa_baja_principal.trim() || null,
            lote_alimento_id: form.lote_alimento_id.trim() || null,
            signos_observados: form.signos_observados.trim() || null,
            nota_galponero: form.nota_galponero.trim() || null,
        };

        try {
            const result = await api.createDailyRecord(
                user.finca_id,
                Number(lotId),
                record,
            );
            setSuccess(result.message);
            setDialogOpen(false);
            setForm((current) => ({
                ...current,
                fecha: localDateValue(),
                edad_lote_dias: "",
                mortalidad_dia: "0",
                descarte_dia: "0",
                causa_baja_principal: "",
                lote_alimento_id: "",
                alimento_servido_kg: "",
                agua_consumida_lt: "",
                huevos_totales: "0",
                huevos_rotos_sucios: "0",
                estado_cama: "SECA",
                manejo_cortinas: "SEMIABIERTAS",
                signos_observados: "",
                nota_galponero: "",
            }));
            try {
                const [historyResult, lotResult] = await Promise.all([
                    api.dailyRecords(user.finca_id, Number(lotId)),
                    api.lots(user.finca_id),
                ]);
                setDailyRecords(historyResult.data);
                setLots(lotResult.data.filter((lot) => lot.estado === "ACTIVO"));
                setHistoryError("");
            } catch (refreshError) {
                setHistoryError(`El registro se guardó, pero no se pudo actualizar la vista: ${refreshError.message}`);
            }
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSubmitting(false);
        }
    }

    const selectedLot = lots.find(
        (lot) => String(lot.lote_id) === String(lotId),
    );

    return (
        <>
            <AppNavigation />
            <PageLayout
                compactTop
                eyebrow="Registro de producción"
                title="Registro diario"
                description="Consulta los registros recientes de cada lote y captura una nueva actividad cuando lo necesites."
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
                {!loading && lots.length === 0 && !error && (
                    <section className={`${cardClassName} p-8 text-center`}>
                        <h2 className="text-lg font-bold text-slate-900">
                            No hay lotes activos disponibles
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                            Activa un lote antes de registrar la operación
                            diaria.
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
                                        setDailyRecords([]);
                                        setHistoryLoading(true);
                                        setHistoryError("");
                                        setLotId(event.target.value);
                                        setSuccess("");
                                    }}
                                >
                                    <option value="">Selecciona un lote</option>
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
                                disabled={!lotId}
                                onClick={() => {
                                    setError("");
                                    setDialogOpen(true);
                                }}
                            >
                                Nuevo registro diario
                            </button>
                        </div>

                        {historyError && (
                            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                                {historyError}
                            </p>
                        )}
                        <section className={`${cardClassName} p-5 sm:p-6`} aria-labelledby="daily-history">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 id="daily-history" className="text-lg font-bold text-slate-900">
                                        Registros recientes del lote {lotId}
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-600">
                                        Últimos 30 registros diarios.
                                    </p>
                                </div>
                                <span className="rounded-full bg-cream px-3 py-1 text-xs font-bold text-slate-700">
                                    {dailyRecords.length} registros
                                </span>
                            </div>
                            {historyLoading ? (
                                <p role="status" className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                                    Consultando historial...
                                </p>
                            ) : dailyRecords.length === 0 ? (
                                <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                                    Aún no hay registros para este lote.
                                </p>
                            ) : (
                                <ol className="mt-4 divide-y divide-slate-100">
                                    {dailyRecords.map((record) => (
                                        <li key={record.registro_id} className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                                            <div>
                                                <p className="font-semibold text-slate-900">
                                                    {new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${record.fecha}T00:00:00`))}
                                                    <span className="ml-2 text-sm font-medium text-slate-500">
                                                        Día {record.edad_lote_dias}
                                                    </span>
                                                </p>
                                                <p className="mt-1 text-sm leading-5 text-slate-600">
                                                    Bajas: {Number(record.mortalidad_dia) + Number(record.descarte_dia)} · Alimento: {record.alimento_servido_kg} kg · Agua: {record.agua_consumida_lt ?? "Sin dato"} L · Huevos: {record.huevos_totales}
                                                </p>
                                                {(record.signos_observados || record.nota_galponero) && (
                                                    <p className="mt-1 wrap-break-word text-sm text-slate-500">
                                                        {[record.signos_observados, record.nota_galponero].filter(Boolean).join(" · ")}
                                                    </p>
                                                )}
                                            </div>
                                            <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                                Cama {record.estado_cama.toLowerCase()}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </section>

                        <FormDialog
                            open={dialogOpen}
                            onClose={() => {
                                if (!submitting) setDialogOpen(false);
                            }}
                            title="Nuevo registro diario"
                            description="Captura los datos observados del lote. La población se actualizará al guardar."
                        >
                    <form
                        className="grid gap-5"
                        onSubmit={handleSubmit}
                    >
                        {error && (
                            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                                Revisa el registro: {error}
                            </p>
                        )}
                        <div className="space-y-5">
                            <section
                                className={`${cardClassName} p-5 sm:p-6`}
                                aria-labelledby="record-basics"
                            >
                                <h2
                                    id="record-basics"
                                    className="text-lg font-bold text-slate-900"
                                >
                                    Lote y fecha
                                </h2>
                                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm sm:col-span-2">
                                        <span className="font-semibold text-slate-600">
                                            Lote seleccionado
                                        </span>
                                        <span className="text-slate-900">
                                            Lote {selectedLot?.lote_id} · Galpón {selectedLot?.galpon_id} · {new Intl.NumberFormat("es-CO").format(Number(selectedLot?.poblacion_actual ?? 0))} aves actuales
                                        </span>
                                    </div>
                                    <label className={fieldLabelClassName}>
                                        Fecha del registro
                                        <input
                                            className={inputClassName}
                                            name="fecha"
                                            type="date"
                                            value={form.fecha}
                                            onChange={updateField}
                                            required
                                        />
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Edad del lote (días)
                                        <input
                                            className={inputClassName}
                                            name="edad_lote_dias"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={form.edad_lote_dias}
                                            onChange={updateField}
                                            required
                                        />
                                    </label>
                                </div>
                            </section>

                            <fieldset className={fieldsetClassName}>
                                <legend className="px-1 text-lg font-bold text-slate-900">
                                    Bajas
                                </legend>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className={fieldLabelClassName}>
                                        Mortalidad del día
                                        <input
                                            className={inputClassName}
                                            name="mortalidad_dia"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={form.mortalidad_dia}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Descartes del día
                                        <input
                                            className={inputClassName}
                                            name="descarte_dia"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={form.descarte_dia}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label
                                        className={`${fieldLabelClassName} sm:col-span-2`}
                                    >
                                        Causa principal de baja
                                        <input
                                            className={inputClassName}
                                            name="causa_baja_principal"
                                            maxLength="80"
                                            value={form.causa_baja_principal}
                                            onChange={updateField}
                                        />
                                    </label>
                                </div>
                            </fieldset>

                            <fieldset className={fieldsetClassName}>
                                <legend className="px-1 text-lg font-bold text-slate-900">
                                    Consumos y producción
                                </legend>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className={fieldLabelClassName}>
                                        Alimento servido (kg)
                                        <input
                                            className={inputClassName}
                                            name="alimento_servido_kg"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={form.alimento_servido_kg}
                                            onChange={updateField}
                                            required
                                        />
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Lote de alimento (opcional)
                                        <input
                                            className={inputClassName}
                                            name="lote_alimento_id"
                                            maxLength="30"
                                            value={form.lote_alimento_id}
                                            onChange={updateField}
                                            aria-describedby="feed-lot-help"
                                        />
                                        <span
                                            id="feed-lot-help"
                                            className="text-xs font-normal text-slate-500"
                                        >
                                            Debe existir en el catálogo.
                                        </span>
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Agua consumida (litros)
                                        <input
                                            className={inputClassName}
                                            name="agua_consumida_lt"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={form.agua_consumida_lt}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Huevos totales
                                        <input
                                            className={inputClassName}
                                            name="huevos_totales"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={form.huevos_totales}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Huevos rotos o sucios
                                        <input
                                            className={inputClassName}
                                            name="huevos_rotos_sucios"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={form.huevos_rotos_sucios}
                                            onChange={updateField}
                                        />
                                    </label>
                                </div>
                            </fieldset>

                            <fieldset className={fieldsetClassName}>
                                <legend className="px-1 text-lg font-bold text-slate-900">
                                    Manejo y observaciones
                                </legend>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <label className={fieldLabelClassName}>
                                        Estado de cama
                                        <select
                                            className={inputClassName}
                                            name="estado_cama"
                                            value={form.estado_cama}
                                            onChange={updateField}
                                        >
                                            <option value="SECA">Seca</option>
                                            <option value="HUMEDA">
                                                Húmeda
                                            </option>
                                            <option value="APELMAZADA">
                                                Apelmazada
                                            </option>
                                        </select>
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Manejo de cortinas
                                        <select
                                            className={inputClassName}
                                            name="manejo_cortinas"
                                            value={form.manejo_cortinas}
                                            onChange={updateField}
                                        >
                                            <option value="ABIERTAS">
                                                Abiertas
                                            </option>
                                            <option value="SEMIABIERTAS">
                                                Semiabiertas
                                            </option>
                                            <option value="CERRADAS">
                                                Cerradas
                                            </option>
                                        </select>
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Signos observados
                                        <input
                                            className={inputClassName}
                                            name="signos_observados"
                                            maxLength="150"
                                            value={form.signos_observados}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label
                                        className={`${fieldLabelClassName} sm:col-span-2`}
                                    >
                                        Nota del galponero
                                        <textarea
                                            className={`${inputClassName} resize-y`}
                                            name="nota_galponero"
                                            rows="4"
                                            value={form.nota_galponero}
                                            onChange={updateField}
                                        />
                                    </label>
                                </div>
                            </fieldset>
                        </div>

                        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                            <div className="flex flex-col-reverse gap-3 sm:flex-row">
                                <button
                                    className={secondaryButtonClassName}
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => setDialogOpen(false)}
                                >
                                    Cancelar
                                </button>
                                <button
                                    className={primaryButtonClassName}
                                    type="submit"
                                    disabled={submitting || !lotId}
                                >
                                    {submitting ? "Guardando..." : "Guardar registro"}
                                </button>
                            </div>
                        </div>
                    </form>
                        </FormDialog>
                    </div>
                )}
            </PageLayout>
        </>
    );
}
