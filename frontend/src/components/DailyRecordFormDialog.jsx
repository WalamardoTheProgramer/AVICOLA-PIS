import FormDialog from "./FormDialog.jsx";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "./LoadingSkeleton.jsx";
import {
    cardClassName,
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "./PageLayout.jsx";
import { formatDate } from "../utils/formatDate.js";

const fieldsetClassName = `${cardClassName} grid gap-4 p-5 sm:p-6`;
const feedPhaseLabels = {
    PRE_INICIO: "Preinicio",
    INICIO: "Inicio",
    CRECIMIENTO: "Crecimiento",
    ACABADO: "Acabado",
    POSTURA: "Postura",
};

function NumberField({ label, form, onChange, name, min, step, required }) {
    return (
        <label className={fieldLabelClassName}>
            {label}
            <input
                className={inputClassName}
                name={name}
                type="number"
                min={min}
                step={step}
                value={form[name]}
                onChange={onChange}
                required={required}
            />
        </label>
    );
}

export default function DailyRecordFormDialog({
    open,
    hasUnsavedChanges,
    onClose,
    onSubmit,
    editingRecordId,
    form,
    formError,
    draftHasChanges,
    draftStorageError,
    selectedLot,
    populationAfterSave,
    foodLots,
    foodLotsLoading,
    foodLotsError,
    onRetryFoodLots,
    onUpdateField,
    submitting,
    lotId,
    onDiscardDraft,
}) {
    return (
        <FormDialog
            open={open}
            hasUnsavedChanges={hasUnsavedChanges && !submitting}
            onClose={onClose}
            title={
                editingRecordId
                    ? "Corregir registro diario"
                    : "Nuevo registro diario"
            }
            description={
                editingRecordId
                    ? "Corrige los datos del registro. La población del lote se recalculará."
                    : "Captura los datos observados del lote. La población se actualizará al guardar."
            }
        >
            <form className="grid gap-5" onSubmit={onSubmit}>
                {formError && (
                    <p
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        Revisa el registro: {formError}
                    </p>
                )}
                {!editingRecordId && draftHasChanges && (
                    <p
                        role="status"
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                    >
                        Borrador guardado automáticamente en este dispositivo.
                    </p>
                )}
                {draftStorageError && (
                    <p
                        role="alert"
                        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                    >
                        {draftStorageError}
                    </p>
                )}
                <div className="space-y-5">
                    <fieldset
                        className={fieldsetClassName}
                        aria-labelledby="record-basics"
                    >
                        <legend
                            id="record-basics"
                            className="px-1 text-lg font-bold text-slate-900"
                        >
                            Lote y fecha
                        </legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm sm:col-span-2">
                                <span className="font-semibold text-slate-600">
                                    Lote seleccionado
                                </span>
                                <span className="text-slate-900">
                                    Lote {selectedLot?.lote_id ?? "—"} · Galpón{" "}
                                    {selectedLot?.galpon_id ?? "—"} ·{" "}
                                    {new Intl.NumberFormat("es-CO").format(
                                        Number(
                                            selectedLot?.poblacion_actual ?? 0,
                                        ),
                                    )}{" "}
                                    aves actuales
                                </span>
                            </div>
                            <div
                                className="rounded-xl border border-olive/20 bg-cream/40 px-4 py-3 text-sm sm:col-span-2"
                                aria-live="polite"
                                aria-atomic="true"
                            >
                                <span className="font-semibold text-slate-700">
                                    Población estimada al guardar:{" "}
                                </span>
                                <span className="font-bold text-slate-900">
                                    {populationAfterSave == null
                                        ? "—"
                                        : new Intl.NumberFormat(
                                              "es-CO",
                                          ).format(populationAfterSave)}{" "}
                                    aves
                                </span>
                            </div>
                            <label className={fieldLabelClassName}>
                                Fecha del registro
                                <input
                                    className={inputClassName}
                                    name="fecha"
                                    type="date"
                                    value={form.fecha}
                                    onChange={onUpdateField}
                                    required
                                />
                            </label>
                            <NumberField
                                label="Edad del lote (días)"
                                name="edad_lote_dias"
                                min="0"
                                step="1"
                                required
                                form={form}
                                onChange={onUpdateField}
                            />
                        </div>
                    </fieldset>

                    <fieldset className={fieldsetClassName}>
                        <legend className="px-1 text-lg font-bold text-slate-900">
                            Bajas del día
                        </legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <NumberField
                                label="Mortalidad del día"
                                name="mortalidad_dia"
                                min="0"
                                step="1"
                                required
                                form={form}
                                onChange={onUpdateField}
                            />
                            <NumberField
                                label="Descartes del día"
                                name="descarte_dia"
                                min="0"
                                step="1"
                                required
                                form={form}
                                onChange={onUpdateField}
                            />
                            <label
                                className={`${fieldLabelClassName} sm:col-span-2`}
                            >
                                Causa principal de baja
                                <input
                                    className={inputClassName}
                                    name="causa_baja_principal"
                                    maxLength="80"
                                    value={form.causa_baja_principal}
                                    onChange={onUpdateField}
                                />
                            </label>
                        </div>
                    </fieldset>

                    <fieldset className={fieldsetClassName}>
                        <legend className="px-1 text-lg font-bold text-slate-900">
                            Consumos y producción
                        </legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <NumberField
                                label="Alimento servido (kg)"
                                name="alimento_servido_kg"
                                min="0"
                                step="0.01"
                                required
                                form={form}
                                onChange={onUpdateField}
                            />
                            <div className="grid gap-1.5">
                                <label
                                    className={fieldLabelClassName}
                                    htmlFor="daily-feed-lot"
                                >
                                    Lote de alimento (opcional)
                                </label>
                                {foodLotsLoading ? (
                                    <SkeletonStatus label="Cargando catálogo de alimentos">
                                        <SkeletonBlock className="h-11 w-full" />
                                    </SkeletonStatus>
                                ) : (
                                    <select
                                        id="daily-feed-lot"
                                        className={inputClassName}
                                        name="lote_alimento_id"
                                        value={form.lote_alimento_id}
                                        onChange={onUpdateField}
                                        disabled={Boolean(foodLotsError)}
                                        aria-describedby="feed-lot-help"
                                    >
                                        <option value="">Sin especificar</option>
                                        {foodLots.map((foodLot) => (
                                            <option
                                                key={foodLot.lote_alimento_id}
                                                value={foodLot.lote_alimento_id}
                                            >
                                                {[
                                                    foodLot.lote_alimento_id,
                                                    feedPhaseLabels[
                                                        foodLot.fase_nutricional
                                                    ] ?? foodLot.fase_nutricional,
                                                    foodLot.proveedor,
                                                    foodLot.fecha_fabricacion
                                                        ? formatDate(
                                                              foodLot.fecha_fabricacion,
                                                          )
                                                        : null,
                                                ]
                                                    .filter(Boolean)
                                                    .join(" · ")}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <span
                                    id="feed-lot-help"
                                    className="text-xs font-normal text-slate-500"
                                >
                                    Selecciona un lote del catálogo si se conoce.
                                </span>
                                {foodLotsError && (
                                    <div
                                        role="alert"
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                                    >
                                        <span>
                                            No se pudo cargar el catálogo:{" "}
                                            {foodLotsError}
                                        </span>
                                        <RetryButton onClick={onRetryFoodLots} />
                                    </div>
                                )}
                                {!foodLotsLoading &&
                                    !foodLotsError &&
                                    foodLots.length === 0 && (
                                        <span className="text-xs font-normal text-slate-500">
                                            No hay lotes de alimento en el
                                            catálogo.
                                        </span>
                                    )}
                            </div>
                            <NumberField
                                label="Agua consumida (litros)"
                                name="agua_consumida_lt"
                                min="0"
                                step="0.01"
                                form={form}
                                onChange={onUpdateField}
                            />
                            <NumberField
                                label="Huevos totales"
                                name="huevos_totales"
                                min="0"
                                step="1"
                                required
                                form={form}
                                onChange={onUpdateField}
                            />
                            <NumberField
                                label="Huevos rotos o sucios"
                                name="huevos_rotos_sucios"
                                min="0"
                                step="1"
                                required
                                form={form}
                                onChange={onUpdateField}
                            />
                        </div>
                    </fieldset>

                    <fieldset className={fieldsetClassName}>
                        <legend className="px-1 text-lg font-bold text-slate-900">
                            Manejo y observaciones
                        </legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className={fieldLabelClassName}>
                                Estado de cama
                                <select
                                    className={inputClassName}
                                    name="estado_cama"
                                    value={form.estado_cama}
                                    onChange={onUpdateField}
                                >
                                    <option value="SECA">Seca</option>
                                    <option value="HUMEDA">Húmeda</option>
                                    <option value="APELMAZADA">
                                        Apelmazada
                                    </option>
                                </select>
                            </label>
                            <label className={fieldLabelClassName}>
                                Manejo de cortinas
                                <select
                                    className={inputClassName}
                                    name="manejo_cortinas"
                                    value={form.manejo_cortinas}
                                    onChange={onUpdateField}
                                >
                                    <option value="ABIERTAS">Abiertas</option>
                                    <option value="SEMIABIERTAS">
                                        Semiabiertas
                                    </option>
                                    <option value="CERRADAS">Cerradas</option>
                                </select>
                            </label>
                            <label className={fieldLabelClassName}>
                                Signos observados
                                <input
                                    className={inputClassName}
                                    name="signos_observados"
                                    maxLength="150"
                                    value={form.signos_observados}
                                    onChange={onUpdateField}
                                />
                            </label>
                            <label
                                className={`${fieldLabelClassName} sm:col-span-2`}
                            >
                                Nota del galponero
                                <textarea
                                    className={`${inputClassName} resize-y`}
                                    name="nota_galponero"
                                    rows="4"
                                    value={form.nota_galponero}
                                    onChange={onUpdateField}
                                />
                            </label>
                        </div>
                    </fieldset>
                </div>
                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                    <div className="flex flex-col-reverse gap-3 sm:flex-row">
                        <button
                            className={secondaryButtonClassName}
                            type="button"
                            data-dialog-close
                            disabled={submitting}
                            onClick={onClose}
                        >
                            Cancelar
                        </button>
                        <button
                            className={primaryButtonClassName}
                            type="submit"
                            disabled={submitting || !lotId}
                        >
                            {submitting
                                ? "Guardando..."
                                : editingRecordId
                                  ? "Guardar cambios"
                                  : "Guardar registro"}
                        </button>
                    </div>
                    {!editingRecordId && draftHasChanges && (
                        <button
                            className={secondaryButtonClassName}
                            type="button"
                            disabled={submitting}
                            onClick={onDiscardDraft}
                        >
                            Descartar borrador
                        </button>
                    )}
                </div>
            </form>
        </FormDialog>
    );
}
