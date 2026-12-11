import FormDialog from "./FormDialog.jsx";
import {
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "./PageLayout.jsx";

export default function ActionPlanDialogs({
    createOpen,
    createHasUnsavedChanges,
    onCloseCreate,
    createForm,
    onChangeCreate,
    lots,
    responsibles,
    priorities,
    priorityLabels,
    onCreate,
    saving,
    formError,
    statusOpen,
    statusHasUnsavedChanges,
    onCloseStatus,
    editingPlan,
    nextStatus,
    onChangeStatus,
    statuses,
    statusLabels,
    updatingPlanId,
    onUpdateStatus,
}) {
    return (
        <>
            <FormDialog
                open={createOpen}
                hasUnsavedChanges={createHasUnsavedChanges && !saving}
                onClose={onCloseCreate}
                title="Crear plan de acción"
                description="Define una tarea, su responsable y una fecha de seguimiento."
            >
                <form
                    className="grid gap-4 sm:grid-cols-2"
                    onSubmit={onCreate}
                >
                    {formError && (
                        <p
                            role="alert"
                            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:col-span-2"
                        >
                            No se pudo crear el plan: {formError}
                        </p>
                    )}
                    <label className={fieldLabelClassName}>
                        Lote activo
                        <select
                            className={inputClassName}
                            required
                            value={createForm.lote_id}
                            onChange={(event) =>
                                onChangeCreate(
                                    "lote_id",
                                    event.target.value,
                                )
                            }
                        >
                            <option value="">Selecciona un lote</option>
                            {lots.map((lot) => (
                                <option key={lot.lote_id} value={lot.lote_id}>
                                    Lote {lot.lote_id}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className={fieldLabelClassName}>
                        Responsable
                        <select
                            className={inputClassName}
                            required
                            value={createForm.responsable_usuario_id}
                            onChange={(event) =>
                                onChangeCreate(
                                    "responsable_usuario_id",
                                    event.target.value,
                                )
                            }
                        >
                            <option value="">Selecciona responsable</option>
                            {responsibles.map((responsible) => (
                                <option
                                    key={responsible.usuario_id}
                                    value={responsible.usuario_id}
                                >
                                    {responsible.nombre} ({responsible.rol})
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className={fieldLabelClassName}>
                        Título
                        <input
                            className={inputClassName}
                            maxLength="120"
                            required
                            value={createForm.titulo}
                            onChange={(event) =>
                                onChangeCreate("titulo", event.target.value)
                            }
                        />
                    </label>
                    <label className={fieldLabelClassName}>
                        Prioridad
                        <select
                            className={inputClassName}
                            value={createForm.prioridad}
                            onChange={(event) =>
                                onChangeCreate(
                                    "prioridad",
                                    event.target.value,
                                )
                            }
                        >
                            {priorities.map((priority) => (
                                <option key={priority} value={priority}>
                                    {priorityLabels[priority]}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className={fieldLabelClassName}>
                        Fecha límite
                        <input
                            className={inputClassName}
                            type="date"
                            required
                            value={createForm.fecha_limite}
                            onChange={(event) =>
                                onChangeCreate(
                                    "fecha_limite",
                                    event.target.value,
                                )
                            }
                        />
                    </label>
                    <label
                        className={`${fieldLabelClassName} sm:col-span-2`}
                    >
                        Descripción / acciones
                        <textarea
                            className={`${inputClassName} min-h-28 resize-y`}
                            maxLength="5000"
                            required
                            rows="3"
                            value={createForm.descripcion}
                            onChange={(event) =>
                                onChangeCreate(
                                    "descripcion",
                                    event.target.value,
                                )
                            }
                        />
                    </label>
                    {(!lots.length || !responsibles.length) && (
                        <p className="rounded-xl bg-cream px-4 py-3 text-sm text-slate-700 sm:col-span-2">
                            Para asignar un plan se necesita al menos un lote
                            activo y un usuario activo en la finca.
                        </p>
                    )}
                    <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:col-span-2 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            data-dialog-close
                            className={secondaryButtonClassName}
                            onClick={onCloseCreate}
                            disabled={saving}
                        >
                            Cancelar
                        </button>
                        <button
                            className={primaryButtonClassName}
                            type="submit"
                            disabled={
                                saving || !lots.length || !responsibles.length
                            }
                        >
                            {saving ? "Guardando..." : "Crear plan"}
                        </button>
                    </div>
                </form>
            </FormDialog>

            <FormDialog
                open={statusOpen}
                hasUnsavedChanges={
                    statusHasUnsavedChanges && updatingPlanId === null
                }
                onClose={onCloseStatus}
                title="Actualizar estado"
                description={
                    editingPlan
                        ? `Selecciona el nuevo estado de «${editingPlan.titulo}».`
                        : ""
                }
            >
                <form
                    className="grid gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (editingPlan) onUpdateStatus();
                    }}
                >
                    {formError && (
                        <p
                            role="alert"
                            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                        >
                            No se pudo actualizar: {formError}
                        </p>
                    )}
                    <label className={fieldLabelClassName}>
                        Estado del plan
                        <select
                            className={inputClassName}
                            value={nextStatus}
                            onChange={(event) =>
                                onChangeStatus(event.target.value)
                            }
                            required
                        >
                            {statuses.map((status) => (
                                <option key={status} value={status}>
                                    {statusLabels[status]}
                                </option>
                            ))}
                        </select>
                    </label>
                    <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            data-dialog-close
                            className={secondaryButtonClassName}
                            onClick={onCloseStatus}
                            disabled={updatingPlanId !== null}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className={primaryButtonClassName}
                            disabled={
                                updatingPlanId !== null ||
                                !nextStatus ||
                                nextStatus === editingPlan?.estado
                            }
                        >
                            {updatingPlanId !== null
                                ? "Guardando..."
                                : "Guardar estado"}
                        </button>
                    </div>
                </form>
            </FormDialog>
        </>
    );
}
