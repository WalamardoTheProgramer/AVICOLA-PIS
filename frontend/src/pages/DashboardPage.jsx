import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
import { api } from "../api.js";

export default function DashboardPage() {
    const [finca, setFinca] = useState(null);
    const [lots, setLots] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;

        async function loadDashboard() {
            try {
                const fincaResult = await api.finca();
                const lotsResult = await api.lots(fincaResult.data.finca_id);

                if (active) {
                    setFinca(fincaResult.data);
                    setLots(lotsResult.data);
                }
            } catch (requestError) {
                if (active) setError(requestError.message);
            } finally {
                if (active) setLoading(false);
            }
        }

        loadDashboard();
        return () => {
            active = false;
        };
    }, []);

    const activeLots = lots.filter((lot) => lot.estado === "ACTIVO");
    const currentPopulation = activeLots.reduce(
        (total, lot) => total + Number(lot.poblacion_actual),
        0,
    );

    return (
        <>
            <AppNavigation />
            <main className="mx-auto my-6 max-w-5xl">
                <h1 className="text-2xl">Resumen de la finca</h1>
                <p>Finca: {finca?.nombre ?? "Cargando..."}</p>

                <p className="my-4">
                    <Link
                        className="inline-block border px-3 py-2 underline"
                        to="/registro-diario"
                    >
                        Registrar datos de hoy
                    </Link>
                    {" "}
                    <Link className="underline" to="/lotes">
                        Ver todos los lotes
                    </Link>
                </p>

                {loading && (
                    <p role="status">Cargando datos de la finca...</p>
                )}
                {error && <p role="alert">{error}</p>}

                {!loading && !error && (
                    <>
                        <section
                            className="my-6 grid gap-4 sm:grid-cols-2"
                            aria-label="Resumen"
                        >
                            <div className="border p-4">
                                <h2>Lotes activos</h2>
                                <p>{activeLots.length}</p>
                            </div>
                            <div className="border p-4">
                                <h2>Población actual</h2>
                                <p>{currentPopulation}</p>
                            </div>
                        </section>

                        <section className="my-6 border p-4">
                            <h2 className="text-xl">Lotes recientes</h2>
                            {lots.length === 0 ? (
                                <p>No hay lotes registrados.</p>
                            ) : (
                                <ul>
                                    {lots.slice(0, 5).map((lot) => (
                                        <li
                                            className="my-2 border-b py-2"
                                            key={`${lot.finca_id}-${lot.lote_id}`}
                                        >
                                            Lote {lot.lote_id} — {lot.estado} —
                                            población {lot.poblacion_actual}
                                            {lot.estado === "ACTIVO" && (
                                                <>
                                                    {" "}
                                                    <Link
                                                        className="underline"
                                                        to="/registro-diario"
                                                        state={{
                                                            lotId: lot.lote_id,
                                                        }}
                                                    >
                                                        Registrar
                                                    </Link>
                                                </>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        <p>
                            Los indicadores de mortalidad, consumo y pesajes
                            estarán disponibles cuando se implementen sus
                            endpoints.
                        </p>
                    </>
                )}
            </main>
        </>
    );
}
