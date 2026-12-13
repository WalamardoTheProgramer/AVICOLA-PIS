import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import AppNavigation from "../components/AppNavigation.jsx";
import DailyRecordFormDialog from "../components/DailyRecordFormDialog.jsx";
import DailyRecordNotices from "../components/DailyRecordNotices.jsx";
import DailyRecordWorkspace from "../components/DailyRecordWorkspace.jsx";
import RecordMascotNote from "../components/RecordMascotNote.jsx";
import RecordSectionTabs from "../components/RecordSectionTabs.jsx";
import PageLayout from "../components/PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import useActiveLots from "../hooks/useActiveLots.js";
import emptyDailyRecordForm from "../utils/emptyDailyRecordForm.js";
import { useToast } from "../context/ToastContext.jsx";

function dailyRecordToForm(record) {
    return {
        fecha: record.fecha,
        edad_lote_dias: String(record.edad_lote_dias),
        mortalidad_dia: String(record.mortalidad_dia ?? 0),
        descarte_dia: String(record.descarte_dia ?? 0),
        causa_baja_principal: record.causa_baja_principal ?? "",
        lote_alimento_id: record.lote_alimento_id ?? "",
        alimento_servido_kg: String(record.alimento_servido_kg ?? ""),
        agua_consumida_lt:
            record.agua_consumida_lt == null
                ? ""
                : String(record.agua_consumida_lt),
        huevos_totales: String(record.huevos_totales ?? 0),
        huevos_rotos_sucios: String(record.huevos_rotos_sucios ?? 0),
        estado_cama: record.estado_cama ?? "SECA",
        manejo_cortinas: record.manejo_cortinas ?? "SEMIABIERTAS",
        signos_observados: record.signos_observados ?? "",
        nota_galponero: record.nota_galponero ?? "",
    };
}

function deserializeDailyRecordDraft(raw) {
    const saved = JSON.parse(raw);
    if (
        !saved ||
        saved.version !== 1 ||
        !saved.form ||
        typeof saved.form !== "object" ||
        Array.isArray(saved.form)
    ) {
        throw new Error("Formato de borrador no reconocido.");
    }

    const form = emptyDailyRecordForm();
    for (const field of Object.keys(form)) {
        if (typeof saved.form[field] !== "string") {
            throw new Error("El borrador contiene campos no válidos.");
        }
        form[field] = saved.form[field];
    }

    return form;
}

export default function DailyRecordPage() {
    const { user } = useSession();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const queryLotId = searchParams.get("lote") ?? "";
    const { showToast, clearToast } = useToast();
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
    const [submitting, setSubmitting] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [dailyRecords, setDailyRecords] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState("");
    const [historyRetryKey, setHistoryRetryKey] = useState(0);
    const [foodLots, setFoodLots] = useState([]);
    const [foodLotsLoading, setFoodLotsLoading] = useState(false);
    const [foodLotsError, setFoodLotsError] = useState("");
    const [foodLotsRetryKey, setFoodLotsRetryKey] = useState(0);
    const [formError, setFormError] = useState("");
    const [historyActionError, setHistoryActionError] = useState("");
    const [editingRecordId, setEditingRecordId] = useState("");
    const [editingBaseline, setEditingBaseline] = useState(null);
    const [cancelingRecordId, setCancelingRecordId] = useState("");
    const [draftStorageError, setDraftStorageError] = useState("");
    const [draftNotice, setDraftNotice] = useState("");
    const [draftHasChanges, setDraftHasChanges] = useState(false);
    const [draftLoadedKey, setDraftLoadedKey] = useState("");
    const [form, setForm] = useState(emptyDailyRecordForm);
    const draftBeforeEditRef = useRef(null);
    const draftKey = lotId
        ? `avicola-pis:daily-record:draft:${user.usuario_id}:${user.finca_id}:${lotId}`
        : "";
    const editingRecord = dailyRecords.find(
        (record) => String(record.registro_id) === editingRecordId,
    );
    const editingFormDirty =
        editingBaseline !== null &&
        Object.keys(editingBaseline).some(
            (field) => form[field] !== editingBaseline[field],
        );
    const existingLosses = editingRecord
        ? Number(editingRecord.mortalidad_dia) +
          Number(editingRecord.descarte_dia)
        : 0;
    const populationAfterSave = selectedLot
        ? Math.max(
              0,
              Number(selectedLot.poblacion_actual) +
                  existingLosses -
                  Number(form.mortalidad_dia || 0) -
                  Number(form.descarte_dia || 0),
          )
        : null;

    useEffect(() => {
        if (!draftKey) return;

        let nextForm = emptyDailyRecordForm();
        let hasDraft = false;
        setDraftLoadedKey("");
        setDraftStorageError("");
        setDraftNotice("");

        try {
            const rawDraft = window.localStorage.getItem(draftKey);
            if (rawDraft) {
                try {
                    nextForm = deserializeDailyRecordDraft(rawDraft);
                    hasDraft = true;
                    setDraftNotice(
                        "Se restauró el borrador guardado para este lote.",
                    );
                } catch {
                    setDraftNotice(
                        "El borrador local no es válido y se inició un formulario nuevo.",
                    );
                }
            }
        } catch {
            setDraftStorageError(
                "No se pudo leer el borrador local en este dispositivo.",
            );
        }

        setForm(nextForm);
        setDraftHasChanges(hasDraft);
        setDraftLoadedKey(draftKey);
    }, [draftKey]);

    useEffect(() => {
        if (!draftKey || draftLoadedKey !== draftKey || editingRecordId) return;

        try {
            if (draftHasChanges) {
                window.localStorage.setItem(
                    draftKey,
                    JSON.stringify({ version: 1, form }),
                );
            } else {
                window.localStorage.removeItem(draftKey);
            }
            setDraftStorageError("");
        } catch {
            setDraftStorageError(
                "No se pudo guardar el borrador local en este dispositivo.",
            );
        }
    }, [draftHasChanges, draftKey, draftLoadedKey, editingRecordId, form]);

    useEffect(() => {
        if (!lotId || searchParams.get("lote") === lotId) return;
        const nextSearchParams = new URLSearchParams(searchParams);
        nextSearchParams.set("lote", lotId);
        setSearchParams(nextSearchParams, { replace: true });
    }, [lotId, searchParams, setSearchParams]);

    useEffect(() => {
        clearToast();
        setHistoryActionError("");
        if (draftBeforeEditRef.current) {
            setForm(draftBeforeEditRef.current.form);
            setDraftHasChanges(draftBeforeEditRef.current.hasChanges);
            draftBeforeEditRef.current = null;
        }
        setEditingRecordId("");
        setEditingBaseline(null);
        setDialogOpen(false);
    }, [clearToast, location.pathname, lotId]);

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
    }, [historyRetryKey, lotId, user.finca_id]);

    useEffect(() => {
        if (!dialogOpen) return undefined;

        const controller = new AbortController();
        let active = true;
        setFoodLotsLoading(true);
        setFoodLotsError("");
        api.foodLots(user.finca_id, { signal: controller.signal })
            .then(({ data }) => {
                if (active) setFoodLots(data);
            })
            .catch((requestError) => {
                if (active && requestError.name !== "AbortError") {
                    setFoodLotsError(requestError.message);
                }
            })
            .finally(() => {
                if (active) setFoodLotsLoading(false);
            });

        return () => {
            active = false;
            controller.abort();
        };
    }, [dialogOpen, foodLotsRetryKey, user.finca_id]);

    function updateField(event) {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
        if (!editingRecordId) setDraftHasChanges(true);
    }

    function openEditDialog(record) {
        const nextForm = dailyRecordToForm(record);
        draftBeforeEditRef.current = { form, hasChanges: draftHasChanges };
        setForm(nextForm);
        setEditingBaseline(nextForm);
        setEditingRecordId(String(record.registro_id));
        setFormError("");
        setDialogOpen(true);
    }

    function closeDialog() {
        if (submitting) return;
        if (editingRecordId && draftBeforeEditRef.current) {
            setForm(draftBeforeEditRef.current.form);
            setDraftHasChanges(draftBeforeEditRef.current.hasChanges);
            draftBeforeEditRef.current = null;
        }
        setEditingRecordId("");
        setEditingBaseline(null);
        setFormError("");
        setDialogOpen(false);
    }

    async function cancelRecord(record) {
        const recordId = String(record.registro_id);
        if (
            !window.confirm(
                "¿Anular este registro diario? Se conservará en la base de datos, pero dejará de aparecer en el historial.",
            )
        ) {
            return;
        }

        setCancelingRecordId(recordId);
        setHistoryActionError("");
        try {
            await api.cancelDailyRecord(user.finca_id, Number(lotId), recordId);
            setDailyRecords((current) =>
                current.filter((item) => String(item.registro_id) !== recordId),
            );
            showToast("El registro diario se anuló.");
            Promise.all([
                api.dailyRecords(user.finca_id, Number(lotId)),
                refreshLots(),
            ])
                .then(([historyResult]) => setDailyRecords(historyResult.data))
                .catch((refreshError) =>
                    setHistoryActionError(
                        `El registro se anuló, pero no se pudo actualizar la vista: ${refreshError.message}`,
                    ),
                );
        } catch (requestError) {
            setHistoryActionError(requestError.message);
        } finally {
            setCancelingRecordId("");
        }
    }

    function discardDraft() {
        if (!window.confirm("¿Eliminar el borrador guardado de este lote?")) {
            return;
        }
        setForm(emptyDailyRecordForm());
        setDraftHasChanges(false);
        setDraftNotice("Se eliminó el borrador local.");
        setFormError("");
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setFormError("");

        if (
            selectedLot &&
            Number(form.mortalidad_dia) + Number(form.descarte_dia) >
                Number(selectedLot.poblacion_actual) + existingLosses
        ) {
            setFormError(
                "La mortalidad y los descartes no pueden superar la población actual del lote.",
            );
            return;
        }
        if (Number(form.huevos_rotos_sucios) > Number(form.huevos_totales)) {
            setFormError(
                "Los huevos rotos o sucios no pueden superar el total de huevos.",
            );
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
            const saveRecord = editingRecordId
                ? api.updateDailyRecord
                : api.createDailyRecord;
            const result = await saveRecord(
                user.finca_id,
                Number(lotId),
                ...(editingRecordId ? [editingRecordId] : []),
                record,
            );
            setFormError("");
            setDialogOpen(false);
            if (editingRecordId && draftBeforeEditRef.current) {
                setForm(draftBeforeEditRef.current.form);
                setDraftHasChanges(draftBeforeEditRef.current.hasChanges);
                draftBeforeEditRef.current = null;
            } else {
                setForm(emptyDailyRecordForm());
                setDraftHasChanges(false);
                setDraftNotice("");
            }
            showToast(
                result.message ??
                    `Registro diario ${editingRecordId ? "actualizado" : "guardado"} correctamente.`,
            );
            setEditingRecordId("");
            setEditingBaseline(null);
            try {
                const [historyResult] = await Promise.all([
                    api.dailyRecords(user.finca_id, Number(lotId)),
                    refreshLots(),
                ]);
                setDailyRecords(historyResult.data);
                setHistoryError("");
            } catch (refreshError) {
                setHistoryError(
                    `El registro se guardó, pero no se pudo actualizar la vista: ${refreshError.message}`,
                );
            }
        } catch (requestError) {
            setFormError(requestError.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <>
            <AppNavigation />
            <PageLayout
                compactTop
                eyebrow="Registro de producción"
                title="Registro diario"
                description="Consulta los registros de cada lote y captura una nueva actividad cuando lo necesites."
                aside={<RecordMascotNote />}
            >
                <RecordSectionTabs />
                <DailyRecordNotices
                    lotsError={lotsError}
                    refreshLots={refreshLots}
                    lotStorageError={lotStorageError}
                    draftStorageError={draftStorageError}
                    draftNotice={draftNotice}
                />
                <DailyRecordWorkspace
                    loading={loading}
                    lots={lots}
                    lotsError={lotsError}
                    lotId={lotId}
                    selectedLot={selectedLot}
                    canCreate={draftLoadedKey === draftKey}
                    onLotChange={(event) => {
                        setDailyRecords([]);
                        setHistoryLoading(true);
                        setHistoryError("");
                        setHistoryActionError("");
                        setLotId(event.target.value);
                    }}
                    onCreate={() => {
                        setFormError("");
                        setEditingRecordId("");
                        setEditingBaseline(null);
                        setDialogOpen(true);
                    }}
                    records={dailyRecords}
                    recordsLoading={historyLoading}
                    recordsError={historyError}
                    actionError={historyActionError}
                    onRetryRecords={() =>
                        setHistoryRetryKey((current) => current + 1)
                    }
                    onEditRecord={openEditDialog}
                    onCancelRecord={cancelRecord}
                    cancelingRecordId={cancelingRecordId}
                />
                {!loading && lots.length > 0 && (
                    <DailyRecordFormDialog
                        open={dialogOpen}
                        hasUnsavedChanges={
                            (editingRecordId
                                ? editingFormDirty
                                : draftHasChanges) && !submitting
                        }
                        onClose={closeDialog}
                        onSubmit={handleSubmit}
                        editingRecordId={editingRecordId}
                        form={form}
                        formError={formError}
                        draftHasChanges={draftHasChanges}
                        draftStorageError={draftStorageError}
                        selectedLot={selectedLot}
                        populationAfterSave={populationAfterSave}
                        foodLots={foodLots}
                        foodLotsLoading={foodLotsLoading}
                        foodLotsError={foodLotsError}
                        onRetryFoodLots={() =>
                            setFoodLotsRetryKey((current) => current + 1)
                        }
                        onUpdateField={updateField}
                        submitting={submitting}
                        lotId={lotId}
                        onDiscardDraft={discardDraft}
                    />
                )}
            </PageLayout>
        </>
    );
}
