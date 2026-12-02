import { useEffect, useState } from "react";
import AppNavigation from "./AppNavigation.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";

const indicatorLabels = {
    edad_lote_dias: "Edad del lote (días)",
    poblacion_actual: "Población actual",
    mortalidad_acumulada_pct: "Mortalidad acumulada (%)",
    alimento_por_ave_g: "Alimento servido por ave (g)",
    peso_promedio_g: "Peso promedio (g)",
    uniformidad_pct: "Uniformidad (%)",
    postura_pct: "Postura (%)",
    peso_esperado_g: "Peso esperado (g)",
    consumo_ave_esperado_g: "Consumo esperado por ave (g)",
    mortalidad_acum_max_pct: "Mortalidad máxima esperada (%)",
    postura_esperada_pct: "Postura esperada (%)",
};

export default function LotReportPage({ title, reportType }) {
    const { user } = useSession();
    const [lots, setLots] = useState([]);
    const [lotId, setLotId] = useState("");
    const [report, setReport] = useState(null);
    const [loadingLots, setLoadingLots] = useState(true);
    const [loadingReport, setLoadingReport] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        api.lots(user.finca_id)
            .then(({ data }) => {
                if (active) {
                    setLots(data);
                    setLotId(
                        String(
                            data.find((lot) => lot.estado === "ACTIVO")
                                ?.lote_id ?? "",
                        ),
                    );
                }
            })
            .catch((requestError) => {
                if (active) setError(requestError.message);
            })
            .finally(() => {
                if (active) setLoadingLots(false);
            });

        return () => {
            active = false;
        };
    }, [user.finca_id]);

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setReport(null);
        setLoadingReport(true);

        try {
            const loadReport =
                reportType === "deviations" ? api.deviations : api.indicators;
            const result = await loadReport(user.finca_id, Number(lotId));
            setReport(result.data);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setLoadingReport(false);
        }
    }

    const isDeviationReport = reportType === "deviations";

    return (
        <>
            <AppNavigation />
            <main className="mx-auto my-6 max-w-5xl">
                <h1 className="text-2xl">{title}</h1>
                <p>Consulta el análisis más reciente de un lote.</p>

                {loadingLots && <p role="status">Cargando lotes...</p>}
                {!loadingLots && lots.length === 0 && !error && (
                    <p>No hay lotes disponibles.</p>
                )}
                {!loadingLots && lots.length > 0 && (
                    <form
                        className="my-4 flex flex-wrap items-end gap-3"
                        onSubmit={handleSubmit}
                    >
                        <label className="grid gap-1">
                            Lote
                            <select
                                className="border px-2 py-1"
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
                                        Lote {lot.lote_id} ({lot.estado})
                                    </option>
                                ))}
                            </select>
                        </label>
                        <button
                            className="border px-3 py-2"
                            type="submit"
                            disabled={!lotId || loadingReport}
                        >
                            {loadingReport ? "Consultando..." : "Consultar"}
                        </button>
                    </form>
                )}

                {error && <p role="alert">{error}</p>}

                {report && isDeviationReport && (
                    <section className="my-6">
                        <p>
                            Reglas: peso/postura preventiva desde 5% bajo meta,
                            crítica desde 10%; alimento preventiva desde 10% de
                            diferencia y crítica desde 20%; mortalidad preventiva
                            al 80% del máximo.
                        </p>
                        {report.desviaciones.length === 0 ? (
                            <p>No hay desviaciones que mostrar.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-left">
                                    <thead>
                                        <tr>
                                            <th className="border p-2">
                                                Indicador
                                            </th>
                                            <th className="border p-2">
                                                Actual
                                            </th>
                                            <th className="border p-2">
                                                Esperado
                                            </th>
                                            <th className="border p-2">
                                                Diferencia (%)
                                            </th>
                                            <th className="border p-2">
                                                Alerta
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {report.desviaciones.map((item) => (
                                            <tr key={item.indicador}>
                                                <td className="border p-2">
                                                    {item.nombre}
                                                </td>
                                                <td className="border p-2">
                                                    {item.actual}
                                                </td>
                                                <td className="border p-2">
                                                    {item.esperado}
                                                </td>
                                                <td className="border p-2">
                                                    {item.desviacion_pct}
                                                </td>
                                                <td className="border p-2">
                                                    {item.nivel_alerta}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )}

                {report && !isDeviationReport && (
                    <section className="my-6 grid gap-3 sm:grid-cols-2">
                        {Object.entries(indicatorLabels).map(([key, label]) => (
                            <div className="border p-3" key={key}>
                                <h2>{label}</h2>
                                <p>{report[key] ?? "Sin datos"}</p>
                            </div>
                        ))}
                        <p>
                            Último registro:{" "}
                            {report.fecha_ultimo_registro ?? "Sin datos"}
                        </p>
                        <p>
                            Último pesaje:{" "}
                            {report.fecha_ultimo_pesaje ?? "Sin datos"}
                        </p>
                    </section>
                )}
            </main>
        </>
    );
}
