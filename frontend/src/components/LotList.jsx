import { Link } from "react-router-dom";
import { formatDate } from "../utils/formatDate.js";
import { Badge } from "./UIPrimitives.jsx";
import {
    cardClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "./PageLayout.jsx";

const numberFormatter = new Intl.NumberFormat("es-CO");

export default function LotList({ lots, role, closingLotId, onCloseLot }) {
    return (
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
                        {lots.length === 1 ? "lote registrado" : "lotes registrados"}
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
                                <p className="text-xs font-bold uppercase tracking-wide text-olive-dark">
                                    Lote {lot.lote_id}
                                </p>
                                <h3 className="mt-1 text-lg font-bold text-slate-900">
                                    Galpón {lot.galpon_id}
                                </h3>
                            </div>
                            <Badge
                                tone={
                                    lot.estado === "ACTIVO"
                                        ? "success"
                                        : "neutral"
                                }
                            >
                                {lot.estado === "ACTIVO" ? "Activo" : "Cerrado"}
                            </Badge>
                        </div>
                        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                            <div>
                                <dt className="text-xs font-medium text-slate-500">
                                    Población actual
                                </dt>
                                <dd className="mt-1 font-semibold text-slate-900">
                                    {numberFormatter.format(
                                        Number(lot.poblacion_actual ?? 0),
                                    )}{" "}
                                    aves
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs font-medium text-slate-500">
                                    Ingreso
                                </dt>
                                <dd className="mt-1 font-semibold text-slate-900">
                                    {formatDate(lot.fecha_ingreso)}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs font-medium text-slate-500">
                                    Población inicial
                                </dt>
                                <dd className="mt-1 font-semibold text-slate-900">
                                    {numberFormatter.format(
                                        Number(lot.poblacion_inicial ?? 0),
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
                                    to={{
                                        pathname: "/registro-diario",
                                        search: `?lote=${encodeURIComponent(lot.lote_id)}`,
                                    }}
                                >
                                    Registrar actividad
                                </Link>
                                {role === "ADMINISTRADOR" && (
                                    <button
                                        className={secondaryButtonClassName}
                                        type="button"
                                        disabled={
                                            String(closingLotId) ===
                                            String(lot.lote_id)
                                        }
                                        onClick={() => onCloseLot(lot)}
                                    >
                                        {String(closingLotId) ===
                                        String(lot.lote_id)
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
    );
}
