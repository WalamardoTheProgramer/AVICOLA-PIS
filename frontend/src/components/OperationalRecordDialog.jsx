import FormDialog from "./FormDialog.jsx";
import {
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "./PageLayout.jsx";

export default function OperationalRecordDialog({
    open,
    onClose,
    hasUnsavedChanges,
    title,
    description,
    isWeighing,
    selectedLot,
    form,
    formError,
    saving,
    editingRecordId,
    onChange,
    onSubmit,
}) {
    return (
        <FormDialog
            open={open}
            hasUnsavedChanges={hasUnsavedChanges && !saving}
            onClose={onClose}
            title={title}
            description={description}
        >
            <form className="grid content-start gap-5" onSubmit={onSubmit}>
                <div>
                    <p className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                        Lote {selectedLot?.lote_id ?? "—"} · Galpón{" "}
                        {selectedLot?.galpon_id ?? "—"}
                    </p>
                    {formError && (
                        <p
                            role="alert"
                            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                        >
                            No se pudo guardar: {formError}
                        </p>
                    )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className={fieldLabelClassName}>
                        Fecha
                        <input
                            className={inputClassName}
                            name="fecha"
                            type="date"
                            value={form.fecha}
                            onChange={onChange}
                            required
                        />
                    </label>
                    {isWeighing ? (
                        <>
                            <label className={fieldLabelClassName}>
                                Edad del lote (días)
                                <input
                                    className={inputClassName}
                                    name="edad_lote_dias"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={form.edad_lote_dias}
                                    onChange={onChange}
                                    required
                                />
                            </label>
                            <label className={fieldLabelClassName}>
                                Aves muestreadas
                                <input
                                    className={inputClassName}
                                    name="aves_muestreadas"
                                    type="number"
                                    min="1"
                                    max={selectedLot?.poblacion_inicial}
                                    step="1"
                                    value={form.aves_muestreadas}
                                    onChange={onChange}
                                    required
                                />
                            </label>
                            <label className={fieldLabelClassName}>
                                Peso promedio (g)
                                <input
                                    className={inputClassName}
                                    name="peso_promedio_g"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={form.peso_promedio_g}
                                    onChange={onChange}
                                    required
                                />
                            </label>
                            <label className={fieldLabelClassName}>
                                Uniformidad (%) · opcional
                                <input
                                    className={inputClassName}
                                    name="uniformidad_pct"
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    value={form.uniformidad_pct}
                                    onChange={onChange}
                                />
                            </label>
                        </>
                    ) : (
                        <>
                            <label className={fieldLabelClassName}>
                                Tipo de evento
                                <select
                                    className={inputClassName}
                                    name="tipo_evento"
                                    value={form.tipo_evento}
                                    onChange={onChange}
                                >
                                    <option value="VACUNA">Vacuna</option>
                                    <option value="TRATAMIENTO">
                                        Tratamiento
                                    </option>
                                    <option value="VITAMINAS">Vitaminas</option>
                                    <option value="FALLA_OPERATIVA">
                                        Falla operativa
                                    </option>
                                </select>
                            </label>
                            <label
                                className={`${fieldLabelClassName} sm:col-span-2`}
                            >
                                Descripción
                                <input
                                    className={inputClassName}
                                    name="descripcion"
                                    maxLength="150"
                                    value={form.descripcion}
                                    onChange={onChange}
                                    required
                                />
                            </label>
                            <label
                                className={`${fieldLabelClassName} sm:col-span-2`}
                            >
                                Observación · opcional
                                <textarea
                                    className={`${inputClassName} resize-y`}
                                    name="observacion"
                                    value={form.observacion}
                                    onChange={onChange}
                                    rows="3"
                                />
                            </label>
                        </>
                    )}
                </div>
                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                    <button
                        className={secondaryButtonClassName}
                        type="button"
                        data-dialog-close
                        disabled={saving}
                        onClick={onClose}
                    >
                        Cancelar
                    </button>
                    <button
                        className={primaryButtonClassName}
                        type="submit"
                        disabled={saving}
                    >
                        {saving
                            ? "Guardando..."
                            : editingRecordId
                              ? "Guardar cambios"
                              : isWeighing
                                ? "Guardar pesaje"
                                : "Guardar evento"}
                    </button>
                </div>
            </form>
        </FormDialog>
    );
}
