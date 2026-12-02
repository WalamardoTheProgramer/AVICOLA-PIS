import { useEffect, useState } from "react";
import AppNavigation from "./AppNavigation.jsx";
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
    const isWeighing = mode === "weighings";
    const [lots, setLots] = useState([]);
    const [lotId, setLotId] = useState("");
    const [records, setRecords] = useState([]);
    const [form, setForm] = useState(() => emptyForm(mode));
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        let active = true;
        api.lots(user.finca_id)
            .then(({ data }) => {
                const activeLots = data.filter(
                    (lot) => lot.estado === "ACTIVO",
                );
                if (active) {
                    setLots(activeLots);
                    setLotId(String(activeLots[0]?.lote_id ?? ""));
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
            return undefined;
        }

        let active = true;
        const loadRecords = isWeighing ? api.weighings : api.events;
        loadRecords(user.finca_id, Number(lotId))
            .then(({ data }) => {
                if (active) setRecords(data);
            })
            .catch((requestError) => {
                if (active) setError(requestError.message);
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
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <>
            <AppNavigation />
            <main className="mx-auto my-6 max-w-5xl">
                <h1 className="text-2xl">
                    {isWeighing ? "Pesajes semanales" : "Eventos sanitarios"}
                </h1>

                {loading && <p role="status">Cargando lotes...</p>}
                {!loading && lots.length === 0 && (
                    <p>No hay lotes activos disponibles.</p>
                )}
                {!loading && lots.length > 0 && (
                    <>
                        <label className="my-3 grid max-w-sm gap-1">
                            Lote
                            <select
                                className="border px-2 py-1"
                                value={lotId}
                                onChange={(event) =>
                                    setLotId(event.target.value)
                                }
                            >
                                {lots.map((lot) => (
                                    <option
                                        key={`${lot.finca_id}-${lot.lote_id}`}
                                        value={lot.lote_id}
                                    >
                                        Lote {lot.lote_id}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <form
                            className="my-4 grid max-w-lg gap-3"
                            onSubmit={handleSubmit}
                        >
                            <label className="grid gap-1">
                                Fecha
                                <input
                                    className="border px-2 py-1"
                                    name="fecha"
                                    type="date"
                                    value={form.fecha}
                                    onChange={updateField}
                                    required
                                />
                            </label>
                            {isWeighing ? (
                                <>
                                    <label className="grid gap-1">
                                        Edad del lote (días)
                                        <input
                                            className="border px-2 py-1"
                                            name="edad_lote_dias"
                                            type="number"
                                            min="0"
                                            value={form.edad_lote_dias}
                                            onChange={updateField}
                                            required
                                        />
                                    </label>
                                    <label className="grid gap-1">
                                        Aves muestreadas
                                        <input
                                            className="border px-2 py-1"
                                            name="aves_muestreadas"
                                            type="number"
                                            min="1"
                                            value={form.aves_muestreadas}
                                            onChange={updateField}
                                            required
                                        />
                                    </label>
                                    <label className="grid gap-1">
                                        Peso promedio (g)
                                        <input
                                            className="border px-2 py-1"
                                            name="peso_promedio_g"
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={form.peso_promedio_g}
                                            onChange={updateField}
                                            required
                                        />
                                    </label>
                                    <label className="grid gap-1">
                                        Uniformidad (%) (opcional)
                                        <input
                                            className="border px-2 py-1"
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
                                    <label className="grid gap-1">
                                        Tipo de evento
                                        <select
                                            className="border px-2 py-1"
                                            name="tipo_evento"
                                            value={form.tipo_evento}
                                            onChange={updateField}
                                        >
                                            <option value="VACUNA">Vacuna</option>
                                            <option value="TRATAMIENTO">Tratamiento</option>
                                            <option value="VITAMINAS">Vitaminas</option>
                                            <option value="FALLA_OPERATIVA">
                                                Falla operativa
                                            </option>
                                        </select>
                                    </label>
                                    <label className="grid gap-1">
                                        Descripción
                                        <input
                                            className="border px-2 py-1"
                                            name="descripcion"
                                            maxLength="150"
                                            value={form.descripcion}
                                            onChange={updateField}
                                            required
                                        />
                                    </label>
                                    <label className="grid gap-1">
                                        Observación (opcional)
                                        <textarea
                                            className="border px-2 py-1"
                                            name="observacion"
                                            value={form.observacion}
                                            onChange={updateField}
                                            rows="3"
                                        />
                                    </label>
                                </>
                            )}
                            <button
                                className="w-fit border px-3 py-2"
                                type="submit"
                                disabled={saving}
                            >
                                {saving ? "Guardando..." : "Guardar"}
                            </button>
                        </form>

                        <section className="my-6">
                            <h2 className="text-xl">Historial</h2>
                            {records.length === 0 ? (
                                <p>No hay registros para este lote.</p>
                            ) : (
                                <ul>
                                    {records.map((record) => (
                                        <li
                                            className="my-2 border-b py-2"
                                            key={
                                                isWeighing
                                                    ? record.pesaje_id
                                                    : record.evento_id
                                            }
                                        >
                                            {isWeighing
                                                ? `${record.fecha}: ${record.peso_promedio_g} g, ${record.aves_muestreadas} aves`
                                                : `${record.fecha}: ${record.tipo_evento} — ${record.descripcion}`}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </>
                )}

                {error && <p role="alert">{error}</p>}
                {success && <p role="status">{success}</p>}
            </main>
        </>
    );
}
