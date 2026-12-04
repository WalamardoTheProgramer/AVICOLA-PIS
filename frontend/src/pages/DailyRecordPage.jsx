import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
import MascotNote from "../components/MascotNote.jsx";
import PageLayout, {
    cardClassName,
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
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
                    setLots(data.filter((lot) => lot.estado === "ACTIVO"));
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

    function updateField(event) {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSuccess("");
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
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <>
            <AppNavigation />
            <PageLayout
                eyebrow="Registro de producción"
                title="Registro diario"
                description="Captura manualmente el manejo y la producción del lote. La población se actualizará al guardar."
            >
                {error && (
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
                    <form
                        className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]"
                        onSubmit={handleSubmit}
                    >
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
                                    <label className={fieldLabelClassName}>
                                        Lote activo
                                        <select
                                            className={inputClassName}
                                            value={lotId}
                                            onChange={(event) =>
                                                setLotId(event.target.value)
                                            }
                                            required
                                        >
                                            <option value="">
                                                Selecciona un lote
                                            </option>
                                            {lots.map((lot) => (
                                                <option
                                                    key={`${lot.finca_id}-${lot.lote_id}`}
                                                    value={lot.lote_id}
                                                >
                                                    Lote {lot.lote_id} (galpón{" "}
                                                    {lot.galpon_id}, población{" "}
                                                    {new Intl.NumberFormat(
                                                        "es-CO",
                                                    ).format(
                                                        Number(
                                                            lot.poblacion_actual,
                                                        ),
                                                    )}
                                                    )
                                                </option>
                                            ))}
                                        </select>
                                    </label>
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

                        <aside className="space-y-4 xl:sticky xl:top-36 xl:self-start">
                            <div className={`${cardClassName} p-5`}>
                                <MascotNote
                                    className="mx-auto"
                                    message="Un dato claro hoy ayuda a entender el lote mañana."
                                />
                                <p className="mt-3 text-center text-sm leading-6 text-slate-600">
                                    Registra solo lo observado y revisa las
                                    unidades antes de guardar.
                                </p>
                            </div>
                            <div className={`${cardClassName} p-5`}>
                                <h2 className="font-bold text-slate-900">
                                    Antes de guardar
                                </h2>
                                <ul className="mt-3 list-inside list-disc space-y-2 text-sm leading-5 text-slate-600">
                                    <li>Confirma el lote y la fecha.</li>
                                    <li>Usa las unidades indicadas.</li>
                                    <li>Revisa mortalidad y descartes.</li>
                                </ul>
                                <button
                                    className={`${primaryButtonClassName} mt-5 w-full`}
                                    type="submit"
                                    disabled={submitting || !lotId}
                                >
                                    {submitting
                                        ? "Guardando..."
                                        : "Guardar registro"}
                                </button>
                            </div>
                        </aside>
                    </form>
                )}
            </PageLayout>
        </>
    );
}
