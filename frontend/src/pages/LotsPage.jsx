import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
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
    const [saving, setSaving] = useState(false);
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
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleCloseLot(lotId) {
        setError("");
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
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setClosingLotId(null);
        }
    }

    return (
        <>
            <AppNavigation />
            <main className="mx-auto my-6 max-w-5xl">
                <h1 className="text-2xl">Lotes de la finca</h1>
                <p>Consulta los lotes asociados a tu finca.</p>

                {loading && <p role="status">Cargando lotes...</p>}
                {error && <p role="alert">{error}</p>}

                {user.rol === "ADMINISTRADOR" && !loading && (
                    <form
                        className="my-6 grid gap-3 border p-4 sm:grid-cols-2"
                        onSubmit={handleCreateLot}
                    >
                        <h2 className="text-xl sm:col-span-2">
                            Crear lote
                        </h2>
                        <label>
                            Galpón
                            <select
                                className="block w-full border p-2"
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
                                        {house.codigo_galpon} (ID {house.galpon_id})
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Línea genética
                            <select
                                className="block w-full border p-2"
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
                                        {line.nombre} ({line.tipo_produccion})
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Fecha de ingreso
                            <input
                                className="block w-full border p-2"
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
                        <label>
                            Edad al ingreso (días)
                            <input
                                className="block w-full border p-2"
                                type="number"
                                min="0"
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
                        <label>
                            Población inicial
                            <input
                                className="block w-full border p-2"
                                type="number"
                                min="1"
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
                        <button
                            className="border px-3 py-2 sm:col-span-2"
                            type="submit"
                            disabled={saving || !houses.length || !geneticLines.length}
                        >
                            {saving ? "Guardando..." : "Crear lote"}
                        </button>
                        {(!houses.length || !geneticLines.length) && (
                            <p className="sm:col-span-2">
                                Se necesita al menos un galpón y una línea genética
                                registrados para crear lotes.
                            </p>
                        )}
                    </form>
                )}

                {!loading && !error && lots.length === 0 && (
                    <p>No hay lotes registrados.</p>
                )}
                {!loading && !error && lots.length > 0 && (
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                            <thead>
                                <tr>
                                    <th className="border p-2">Lote</th>
                                    <th className="border p-2">Galpón</th>
                                    <th className="border p-2">Estado</th>
                                    <th className="border p-2">
                                        Población actual
                                    </th>
                                    <th className="border p-2">Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {lots.map((lot) => (
                                    <tr
                                        key={`${lot.finca_id}-${lot.lote_id}`}
                                    >
                                        <td className="border p-2">
                                            {lot.lote_id}
                                        </td>
                                        <td className="border p-2">
                                            {lot.galpon_id}
                                        </td>
                                        <td className="border p-2">
                                            {lot.estado}
                                        </td>
                                        <td className="border p-2">
                                            {lot.poblacion_actual}
                                        </td>
                                        <td className="border p-2">
                                            {lot.estado === "ACTIVO" ? (
                                                <div className="flex flex-wrap gap-3">
                                                    <Link
                                                        className="underline"
                                                        to="/registro-diario"
                                                        state={{
                                                            lotId: lot.lote_id,
                                                        }}
                                                    >
                                                        Registrar datos
                                                    </Link>
                                                    {user.rol === "ADMINISTRADOR" && (
                                                        <button
                                                            className="underline"
                                                            type="button"
                                                            disabled={closingLotId === lot.lote_id}
                                                            onClick={() =>
                                                                handleCloseLot(lot.lote_id)
                                                            }
                                                        >
                                                            {closingLotId === lot.lote_id
                                                                ? "Cerrando..."
                                                                : "Cerrar lote"}
                                                        </button>
                                                    )}
                                                </div>
                                            ) : (
                                                "—"
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </main>
        </>
    );
}
