import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import { localDateValue } from "../utils/localDateValue.js";

const labelClassName = "grid gap-1";
const inputClassName = "w-full border px-2 py-1";
const fieldsetClassName = "grid gap-3 border p-3";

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
            <main className="mx-auto my-6 max-w-5xl">
                <h1 className="text-2xl">Ingresar datos manualmente</h1>
                <p>
                    Registro diario de manejo y producción del lote. La
                    población se actualizará al guardar.
                </p>
                {loading && (
                    <p className="my-3" role="status">
                        Cargando lotes...
                    </p>
                )}
                {error && (
                    <p
                        className="my-3 border p-3"
                        role="alert"
                    >
                        {error}
                    </p>
                )}
                {!loading && lots.length === 0 && !error && (
                    <p className="my-3">
                        No hay lotes activos disponibles para registrar.
                    </p>
                )}
                {!loading && lots.length > 0 && (
                    <form
                        className="my-4 grid gap-4"
                        onSubmit={handleSubmit}
                    >
                        <label className={labelClassName}>
                            Lote activo
                            <select
                                className={inputClassName}
                                value={lotId}
                                onChange={(event) =>
                                    setLotId(event.target.value)
                                }
                                required
                            >
                                <option value="">Selecciona un lote</option>
                                {lots.map((lot) => (
                                    <option
                                        key={`${lot.finca_id}-${lot.lote_id}`}
                                        value={lot.lote_id}
                                    >
                                        Lote {lot.lote_id} (galpón{" "}
                                        {lot.galpon_id}, población{" "}
                                        {lot.poblacion_actual})
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className={labelClassName}>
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
                        <label className={labelClassName}>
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

                        <fieldset className={fieldsetClassName}>
                            <legend>Bajas</legend>
                            <label className={labelClassName}>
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
                            <label className={labelClassName}>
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
                            <label className={labelClassName}>
                                Causa principal de baja
                                <input
                                    className={inputClassName}
                                    name="causa_baja_principal"
                                    maxLength="80"
                                    value={form.causa_baja_principal}
                                    onChange={updateField}
                                />
                            </label>
                        </fieldset>

                        <fieldset className={fieldsetClassName}>
                            <legend>Consumos y producción</legend>
                            <label className={labelClassName}>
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
                            <label className={labelClassName}>
                                ID de lote de alimento (opcional; debe
                                existir en el catálogo)
                                <input
                                    className={inputClassName}
                                    name="lote_alimento_id"
                                    maxLength="30"
                                    value={form.lote_alimento_id}
                                    onChange={updateField}
                                />
                            </label>
                            <label className={labelClassName}>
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
                            <label className={labelClassName}>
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
                            <label className={labelClassName}>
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
                        </fieldset>

                        <fieldset className={fieldsetClassName}>
                            <legend>Manejo y observaciones</legend>
                            <label className={labelClassName}>
                                Estado de cama
                                <select
                                    className={inputClassName}
                                    name="estado_cama"
                                    value={form.estado_cama}
                                    onChange={updateField}
                                >
                                    <option value="SECA">Seca</option>
                                    <option value="HUMEDA">Húmeda</option>
                                    <option value="APELMAZADA">
                                        Apelmazada
                                    </option>
                                </select>
                            </label>
                            <label className={labelClassName}>
                                Manejo de cortinas
                                <select
                                    className={inputClassName}
                                    name="manejo_cortinas"
                                    value={form.manejo_cortinas}
                                    onChange={updateField}
                                >
                                    <option value="ABIERTAS">Abiertas</option>
                                    <option value="SEMIABIERTAS">
                                        Semiabiertas
                                    </option>
                                    <option value="CERRADAS">Cerradas</option>
                                </select>
                            </label>
                            <label className={labelClassName}>
                                Signos observados
                                <input
                                    className={inputClassName}
                                    name="signos_observados"
                                    maxLength="150"
                                    value={form.signos_observados}
                                    onChange={updateField}
                                />
                            </label>
                            <label className={`${labelClassName} sm:col-span-2`}>
                                Nota del galponero
                                <textarea
                                    className={`${inputClassName} resize-y`}
                                    name="nota_galponero"
                                    rows="4"
                                    value={form.nota_galponero}
                                    onChange={updateField}
                                />
                            </label>
                        </fieldset>

                        <button
                            className="w-fit border px-3 py-2"
                            type="submit"
                            disabled={submitting || !lotId}
                        >
                            {submitting
                                ? "Guardando..."
                                : "Guardar registro diario"}
                        </button>
                    </form>
                )}
                {success && (
                    <p className="my-3 border p-3" role="status">
                        {success}
                    </p>
                )}
            </main>
        </>
    );
}
