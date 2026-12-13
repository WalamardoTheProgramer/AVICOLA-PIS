import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import AppNavigation from "./AppNavigation.jsx";
import OperationalRecordDialog from "./OperationalRecordDialog.jsx";
import OperationalRecordHistory from "./OperationalRecordHistory.jsx";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "./LoadingSkeleton.jsx";
import RecordMascotNote from "./RecordMascotNote.jsx";
import RecordSectionTabs from "./RecordSectionTabs.jsx";
import PageLayout, {
    primaryButtonClassName,
} from "./PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import useActiveLots from "../hooks/useActiveLots.js";
import { localDateValue } from "../utils/localDateValue.js";
import { useToast } from "../context/ToastContext.jsx";
import { Alert, EmptyState, SelectField } from "./UIPrimitives.jsx";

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
    const [searchParams, setSearchParams] = useSearchParams();
    const queryLotId = searchParams.get("lote") ?? "";
    const { showToast, clearToast } = useToast();
    const isWeighing = mode === "weighings";
    const {
        lots,
        lotId,
        setLotId,
        selectedLot,
        loading,
        error: lotsError,
        storageError: lotStorageError,
        refreshLots,
    } = useActiveLots(user.finca_id, {
        initialLotId: queryLotId || location.state?.lotId,
        includeClosed: true,
    });
    const [records, setRecords] = useState([]);
    const [formBaseline, setFormBaseline] = useState(() => emptyForm(mode));
    const [form, setForm] = useState(formBaseline);
    const [loadingRecords, setLoadingRecords] = useState(false);
    const [recordsRetryKey, setRecordsRetryKey] = useState(0);
    const [saving, setSaving] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [recordError, setRecordError] = useState("");
    const [recordActionError, setRecordActionError] = useState("");
    const [formError, setFormError] = useState("");
    const [editingRecordId, setEditingRecordId] = useState("");
    const [cancelingRecordId, setCancelingRecordId] = useState("");
    const formDirty = Object.keys(formBaseline).some(
        (field) => form[field] !== formBaseline[field],
    );

    useEffect(() => {
        if (!lotId || searchParams.get("lote") === lotId) return;
        const nextSearchParams = new URLSearchParams(searchParams);
        nextSearchParams.set("lote", lotId);
        setSearchParams(nextSearchParams, { replace: true });
    }, [lotId, searchParams, setSearchParams]);

    useEffect(() => {
        clearToast();
        setRecordActionError("");
        setFormError("");
        setEditingRecordId("");
        setDialogOpen(false);
    }, [clearToast, location.pathname, lotId]);

    useEffect(() => {
        if (!lotId) {
            setRecords([]);
            setLoadingRecords(false);
            setRecordError("");
            return undefined;
        }

        let active = true;
        setLoadingRecords(true);
        setRecordError("");
        const loadRecords = isWeighing ? api.weighings : api.events;
        loadRecords(user.finca_id, Number(lotId))
            .then(({ data }) => {
                if (active) setRecords(data);
            })
            .catch((requestError) => {
                if (active) setRecordError(requestError.message);
            })
            .finally(() => {
                if (active) setLoadingRecords(false);
            });

        return () => {
            active = false;
        };
    }, [isWeighing, lotId, recordsRetryKey, user.finca_id]);

    function updateField(event) {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    }

    function openEditDialog(record) {
        const nextForm = isWeighing
            ? {
                  fecha: record.fecha,
                  edad_lote_dias: String(record.edad_lote_dias),
                  aves_muestreadas: String(record.aves_muestreadas),
                  peso_promedio_g: String(record.peso_promedio_g),
                  uniformidad_pct:
                      record.uniformidad_pct == null
                          ? ""
                          : String(record.uniformidad_pct),
              }
            : {
                  fecha: record.fecha,
                  tipo_evento: record.tipo_evento,
                  descripcion: record.descripcion,
                  observacion: record.observacion ?? "",
              };
        setFormBaseline(nextForm);
        setForm(nextForm);
        setEditingRecordId(
            String(isWeighing ? record.pesaje_id : record.evento_id),
        );
        setFormError("");
        setDialogOpen(true);
    }

    function closeDialog() {
        if (saving) return;
        setFormError("");
        setEditingRecordId("");
        setDialogOpen(false);
    }

    async function cancelRecord(record) {
        const recordId = String(
            isWeighing ? record.pesaje_id : record.evento_id,
        );
        if (!window.confirm("¿Anular este registro? Se conservará en la base de datos, pero dejará de aparecer en el historial.")) {
            return;
        }

        setCancelingRecordId(recordId);
        setRecordActionError("");
        try {
            const cancel = isWeighing ? api.cancelWeighing : api.cancelEvent;
            await cancel(user.finca_id, Number(lotId), recordId);
            setRecords((current) =>
                current.filter((item) =>
                    String(isWeighing ? item.pesaje_id : item.evento_id) !==
                    recordId,
                ),
            );
            showToast(
                isWeighing
                    ? "El pesaje se anuló."
                    : "El evento sanitario se anuló.",
            );
        } catch (requestError) {
            setRecordActionError(requestError.message);
        } finally {
            setCancelingRecordId("");
        }
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setFormError("");
        if (
            isWeighing &&
            selectedLot &&
            Number(form.aves_muestreadas) >
                Number(selectedLot.poblacion_inicial)
        ) {
            setFormError(
                "La muestra no puede superar la población inicial del lote.",
            );
            return;
        }
        if (!isWeighing && !form.descripcion.trim()) {
            setFormError("La descripción es obligatoria.");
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
            const saveRecord = editingRecordId
                ? isWeighing
                    ? api.updateWeighing
                    : api.updateEvent
                : isWeighing
                  ? api.createWeighing
                  : api.createEvent;
            const result = await saveRecord(
                user.finca_id,
                Number(lotId),
                ...(editingRecordId ? [editingRecordId] : []),
                payload,
            );
            const savedRecord =
                result.data ??
                (isWeighing
                    ? { pesaje_id: editingRecordId, ...payload }
                    : { evento_id: editingRecordId, ...payload });
            setRecords((current) =>
                editingRecordId
                    ? current.map((record) =>
                          String(
                              isWeighing
                                  ? record.pesaje_id
                                  : record.evento_id,
                          ) === editingRecordId
                              ? savedRecord
                              : record,
                      )
                    : [savedRecord, ...current],
            );
            showToast(
                isWeighing
                    ? `Pesaje ${editingRecordId ? "actualizado" : "guardado"} correctamente.`
                    : `Evento ${editingRecordId ? "actualizado" : "guardado"} correctamente.`,
            );
            setFormError("");
            setEditingRecordId("");
            setForm(emptyForm(mode));
            setDialogOpen(false);
        } catch (requestError) {
            setFormError(requestError.message);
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
                {lotsError && (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        <span>
                            No se pudieron cargar los lotes: {lotsError}
                        </span>
                        <RetryButton
                            onClick={() => refreshLots().catch(() => {})}
                        />
                    </div>
                )}
                {lotStorageError && (
                    <p
                        role="alert"
                        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                    >
                        {lotStorageError}
                    </p>
                )}
                {loading && (
                    <SkeletonStatus
                        label="Cargando selector de lotes"
                        className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
                    >
                        <div className="w-full max-w-xs space-y-2">
                            <SkeletonBlock className="h-4 w-28" />
                            <SkeletonBlock className="h-11 w-full" />
                        </div>
                        <SkeletonBlock className="h-11 w-44" />
                    </SkeletonStatus>
                )}
                {!loading && lots.length === 0 && !lotsError && (
                    <EmptyState
                        title="No hay lotes disponibles"
                        description={`Debe existir un lote para consultar o registrar ${
                            isWeighing ? "pesajes" : "eventos sanitarios"
                        }.`}
                        action={
                            <Link to="/lotes" className={primaryButtonClassName}>
                                Ver lotes
                            </Link>
                        }
                    />
                )}
                {!loading && lots.length > 0 && (
                    <div className="space-y-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                            <SelectField
                                label="Consultar lote"
                                className="sm:max-w-xs"
                                value={lotId}
                                onChange={(event) => {
                                    setRecords([]);
                                    setLoadingRecords(true);
                                    setRecordError("");
                                    setLotId(event.target.value);
                                }}
                            >
                                    {lots.map((lot) => (
                                        <option
                                            key={`${lot.finca_id}-${lot.lote_id}`}
                                            value={lot.lote_id}
                                        >
                                            Lote {lot.lote_id} · Galpón{" "}
                                            {lot.galpon_id}
                                            {lot.estado === "CERRADO"
                                                ? " · Cerrado"
                                                : ""}
                                        </option>
                                    ))}
                            </SelectField>
                            <button
                                type="button"
                                className={primaryButtonClassName}
                                onClick={() => {
                                    setFormError("");
                                    setEditingRecordId("");
                                    const nextForm = emptyForm(mode);
                                    setFormBaseline(nextForm);
                                    setForm(nextForm);
                                    setDialogOpen(true);
                                }}
                                disabled={selectedLot?.estado !== "ACTIVO"}
                            >
                                {isWeighing
                                    ? "Registrar pesaje"
                                    : "Registrar evento"}
                            </button>
                        </div>
                        {selectedLot?.estado === "CERRADO" && (
                            <Alert tone="info">
                                Este lote está cerrado. Puedes consultar y corregir
                                su historial, pero no agregar registros nuevos.
                            </Alert>
                        )}

                        <OperationalRecordDialog
                            open={dialogOpen}
                            hasUnsavedChanges={formDirty}
                            onClose={closeDialog}
                            title={`${editingRecordId ? "Editar" : "Registrar"} ${
                                isWeighing ? "pesaje" : "evento sanitario"
                            }`}
                            description={description}
                            isWeighing={isWeighing}
                            selectedLot={selectedLot}
                            form={form}
                            formError={formError}
                            saving={saving}
                            editingRecordId={editingRecordId}
                            onChange={updateField}
                            onSubmit={handleSubmit}
                        />

                        <OperationalRecordHistory
                            isWeighing={isWeighing}
                            records={records}
                            loading={loadingRecords}
                            error={recordError}
                            actionError={recordActionError}
                            onRetry={() =>
                                setRecordsRetryKey((current) => current + 1)
                            }
                            onEdit={openEditDialog}
                            onCancel={cancelRecord}
                            cancelingRecordId={cancelingRecordId}
                        />
                    </div>
                )}
            </PageLayout>
        </>
    );
}
