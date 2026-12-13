import { Link } from "react-router-dom";
import DailyRecordHistory from "./DailyRecordHistory.jsx";
import { SkeletonBlock, SkeletonStatus } from "./LoadingSkeleton.jsx";
import { primaryButtonClassName } from "./PageLayout.jsx";
import { Alert, EmptyState, SelectField } from "./UIPrimitives.jsx";

export default function DailyRecordWorkspace({
    loading,
    lots,
    lotsError,
    lotId,
    selectedLot,
    canCreate,
    onLotChange,
    onCreate,
    records,
    recordsLoading,
    recordsError,
    actionError,
    onRetryRecords,
    onEditRecord,
    onCancelRecord,
    cancelingRecordId,
}) {
    if (loading) {
        return (
            <SkeletonStatus
                label="Cargando selector de lotes"
                className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
            >
                <div className="w-full max-w-xs space-y-2">
                    <SkeletonBlock className="h-4 w-28" />
                    <SkeletonBlock className="h-11 w-full" />
                </div>
                <SkeletonBlock className="h-11 w-48" />
            </SkeletonStatus>
        );
    }

    if (!lots.length) {
        return lotsError ? null : (
            <EmptyState
                title="No hay lotes disponibles"
                description="Crea un lote para comenzar a registrar operaciones diarias."
                action={
                    <Link to="/lotes" className={primaryButtonClassName}>
                        Ver lotes
                    </Link>
                }
            />
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <SelectField
                    label="Consultar lote"
                    className="sm:max-w-xs"
                    value={lotId}
                    onChange={onLotChange}
                >
                    {lots.map((lot) => (
                        <option
                            key={`${lot.finca_id}-${lot.lote_id}`}
                            value={lot.lote_id}
                        >
                            Lote {lot.lote_id} · Galpón {lot.galpon_id}
                            {lot.estado === "CERRADO" ? " · Cerrado" : ""}
                        </option>
                    ))}
                </SelectField>
                <button
                    type="button"
                    className={primaryButtonClassName}
                    disabled={
                        !lotId || selectedLot?.estado !== "ACTIVO" || !canCreate
                    }
                    onClick={onCreate}
                >
                    Nuevo registro diario
                </button>
            </div>
            {selectedLot?.estado === "CERRADO" && (
                <Alert tone="info">
                    Este lote está cerrado. Puedes consultar y corregir su
                    historial, pero no agregar registros nuevos.
                </Alert>
            )}
            <DailyRecordHistory
                lotId={lotId}
                records={records}
                loading={recordsLoading}
                error={recordsError}
                actionError={actionError}
                onRetry={onRetryRecords}
                onEdit={onEditRecord}
                onCancel={onCancelRecord}
                cancelingRecordId={cancelingRecordId}
            />
        </div>
    );
}
