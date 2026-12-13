import { useEffect, useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";
import FormDialog from "../components/FormDialog.jsx";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "../components/LoadingSkeleton.jsx";
import MascotNote from "../components/MascotNote.jsx";
import PageLayout, {
    cardClassName,
    fieldLabelClassName,
    inputClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "../components/PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import { formatDate } from "../utils/formatDate.js";

const initialForms = {
    house: {
        codigo_galpon: "",
        area_m2: "",
        capacidad_aves: "",
        estado: "ACTIVO",
    },
    line: {
        nombre: "",
        tipo_produccion: "ENGORDE",
    },
    food: {
        lote_alimento_id: "",
        fase_nutricional: "PRE_INICIO",
        proveedor: "",
        fecha_fabricacion: "",
    },
};

const houseStates = {
    ACTIVO: "Activo",
    DESINFECCION: "En desinfección",
    INACTIVO: "Inactivo",
};

const foodPhases = {
    PRE_INICIO: "Preinicio",
    INICIO: "Inicio",
    CRECIMIENTO: "Crecimiento",
    ACABADO: "Acabado",
    POSTURA: "Postura",
};

function upsertItem(items, item, idField, editedItem) {
    if (!editedItem) return [...items, item];

    return items.map((current) =>
        String(current[idField]) === String(editedItem[idField])
            ? item
            : current,
    );
}

export default function AdministrationPage() {
    const { user } = useSession();
    const [houses, setHouses] = useState([]);
    const [lines, setLines] = useState([]);
    const [foodLots, setFoodLots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");
    const [actionError, setActionError] = useState("");
    const [retryKey, setRetryKey] = useState(0);
    const [dialog, setDialog] = useState(null);
    const [formBaseline, setFormBaseline] = useState(initialForms.house);
    const [form, setForm] = useState(initialForms.house);
    const [formError, setFormError] = useState("");
    const [success, setSuccess] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setPageError("");
        setActionError("");

        Promise.all([
            api.adminHouses(user.finca_id),
            api.geneticLines(user.finca_id),
            api.foodLots(user.finca_id),
        ])
            .then(([houseResult, lineResult, foodResult]) => {
                if (!active) return;
                setHouses(houseResult.data);
                setLines(lineResult.data);
                setFoodLots(foodResult.data);
            })
            .catch((requestError) => {
                if (active) setPageError(requestError.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [retryKey, user.finca_id]);

    function openDialog(type, record = null) {
        setFormError("");
        setActionError("");
        setSuccess("");
        const nextForm = record
            ? { ...initialForms[type], ...record }
            : initialForms[type];
        setForm(nextForm);
        setFormBaseline(nextForm);
        setDialog({ type, record });
    }

    function closeDialog() {
        if (saving) return;
        setFormError("");
        setDialog(null);
    }

    function updateField(event) {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    }

    const formDirty =
        dialog !== null &&
        Object.keys(formBaseline).some(
            (field) => form[field] !== formBaseline[field],
        );

    async function handleSubmit(event) {
        event.preventDefault();
        if (!dialog) return;
        setFormError("");
        setSuccess("");
        setSaving(true);

        try {
            let result;
            let setItems;
            let idField;
            let label;
            let payload = form;

            if (dialog.type === "house") {
                payload = {
                    ...form,
                    area_m2: Number(form.area_m2),
                    capacidad_aves: Number(form.capacidad_aves),
                };
                result = dialog.record
                    ? await api.updateHouse(
                          user.finca_id,
                          dialog.record.galpon_id,
                          payload,
                      )
                    : await api.createHouse(user.finca_id, payload);
                setItems = setHouses;
                idField = "galpon_id";
                label = "Galpón";
            } else if (dialog.type === "line") {
                payload = {
                    nombre: form.nombre.trim(),
                    tipo_produccion: form.tipo_produccion,
                };
                result = dialog.record
                    ? await api.updateGeneticLine(
                          user.finca_id,
                          dialog.record.linea_id,
                          payload,
                      )
                    : await api.createGeneticLine(user.finca_id, payload);
                setItems = setLines;
                idField = "linea_id";
                label = "Línea genética";
            } else {
                payload = {
                    ...form,
                    lote_alimento_id: form.lote_alimento_id.trim(),
                    proveedor: form.proveedor.trim() || null,
                    fecha_fabricacion: form.fecha_fabricacion || null,
                };
                result = dialog.record
                    ? await api.updateFoodLot(
                          user.finca_id,
                          dialog.record.lote_alimento_id,
                          payload,
                      )
                    : await api.createFoodLot(user.finca_id, payload);
                setItems = setFoodLots;
                idField = "lote_alimento_id";
                label = "Lote de alimento";
            }

            setItems((current) =>
                upsertItem(current, result.data, idField, dialog.record),
            );
            setSuccess(
                `${label} ${dialog.record ? "actualizado" : "creado"} correctamente.`,
            );
            setDialog(null);
        } catch (requestError) {
            setFormError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    async function deleteCatalogItem(type, item) {
        const isLine = type === "line";
        const label = isLine ? "la línea genética" : "el lote de alimento";
        if (
            !window.confirm(
                `¿Eliminar ${label} ${isLine ? item.nombre : item.lote_alimento_id}?`,
            )
        ) {
            return;
        }

        setPageError("");
        setActionError("");
        setSuccess("");
        setSaving(true);
        try {
            if (isLine) {
                await api.deleteGeneticLine(user.finca_id, item.linea_id);
                setLines((current) =>
                    current.filter(
                        (line) =>
                            String(line.linea_id) !== String(item.linea_id),
                    ),
                );
            } else {
                await api.deleteFoodLot(user.finca_id, item.lote_alimento_id);
                setFoodLots((current) =>
                    current.filter(
                        (foodLot) =>
                            foodLot.lote_alimento_id !== item.lote_alimento_id,
                    ),
                );
            }
            setSuccess(
                `${isLine ? "Línea genética" : "Lote de alimento"} eliminado.`,
            );
        } catch (requestError) {
            setActionError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    if (user.rol !== "ADMINISTRADOR") {
        return (
            <>
                <AppNavigation />
                <PageLayout
                    eyebrow="Administración"
                    title="Catálogos y galpones"
                    description="La gestión está restringida a administradores."
                >
                    <p
                        role="alert"
                        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                    >
                        Tu cuenta no tiene permisos para administrar estos
                        datos.
                    </p>
                </PageLayout>
            </>
        );
    }

    return (
        <>
            <AppNavigation />
            <PageLayout
                eyebrow="Administración de finca"
                title="Galpones y catálogos"
                description="Administra las instalaciones de esta finca y los catálogos usados en la operación."
                aside={
                    <MascotNote message="Los cambios en los catálogos globales se comparten con todas las fincas." />
                }
            >
                {pageError && (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        <span>{pageError}</span>
                        <RetryButton
                            onClick={() =>
                                setRetryKey((current) => current + 1)
                            }
                        />
                    </div>
                )}
                {actionError && (
                    <p
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        {actionError}
                    </p>
                )}
                {success && (
                    <p
                        role="status"
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                    >
                        {success}
                    </p>
                )}

                {loading ? (
                    <SkeletonStatus
                        label="Cargando administración de finca"
                        className="grid gap-4 sm:grid-cols-2"
                    >
                        {[0, 1, 2, 3].map((item) => (
                            <article
                                key={item}
                                className={`${cardClassName} p-5`}
                            >
                                <SkeletonBlock className="h-5 w-36" />
                                <SkeletonBlock className="mt-3 h-4 w-48" />
                                <SkeletonBlock className="mt-5 h-10 w-28" />
                            </article>
                        ))}
                    </SkeletonStatus>
                ) : (
                    !pageError && (
                        <div className="space-y-8">
                            <section
                                aria-labelledby="houses-heading"
                                className="space-y-4"
                            >
                                <div className="flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2
                                            id="houses-heading"
                                            className="text-xl font-bold text-slate-900"
                                        >
                                            Galpones de la finca
                                        </h2>
                                        <p className="mt-1 text-sm text-slate-600">
                                            Configura capacidad y disponibilidad
                                            para nuevos lotes.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        className={primaryButtonClassName}
                                        onClick={() => openDialog("house")}
                                        disabled={saving}
                                    >
                                        Crear galpón
                                    </button>
                                </div>
                                {houses.length === 0 ? (
                                    <div
                                        className={`${cardClassName} p-6 text-sm text-slate-600`}
                                    >
                                        Aún no hay galpones registrados en esta
                                        finca.
                                    </div>
                                ) : (
                                    <ul className="grid gap-4 lg:grid-cols-2">
                                        {houses.map((house) => (
                                            <li
                                                key={`${house.finca_id}-${house.galpon_id}`}
                                                className={`${cardClassName} flex flex-wrap items-start justify-between gap-4 p-5`}
                                            >
                                                <div>
                                                    <p className="text-xs font-bold uppercase tracking-wide text-olive-dark">
                                                        Galpón {house.galpon_id}
                                                    </p>
                                                    <h3 className="mt-1 text-lg font-bold text-slate-900">
                                                        {house.codigo_galpon}
                                                    </h3>
                                                    <p className="mt-2 text-sm text-slate-600">
                                                        {house.area_m2} m² ·
                                                        capacidad{" "}
                                                        {new Intl.NumberFormat(
                                                            "es-CO",
                                                        ).format(
                                                            house.capacidad_aves,
                                                        )}{" "}
                                                        aves
                                                    </p>
                                                    <span className="mt-3 inline-flex rounded-full bg-cream px-3 py-1 text-xs font-semibold text-slate-700">
                                                        {houseStates[
                                                            house.estado
                                                        ] ?? house.estado}
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    className={
                                                        secondaryButtonClassName
                                                    }
                                                    onClick={() =>
                                                        openDialog(
                                                            "house",
                                                            house,
                                                        )
                                                    }
                                                    disabled={saving}
                                                >
                                                    Editar
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>

                            <section
                                aria-labelledby="lines-heading"
                                className="space-y-4"
                            >
                                <div className="flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2
                                            id="lines-heading"
                                            className="text-xl font-bold text-slate-900"
                                        >
                                            Líneas genéticas
                                        </h2>
                                        <p className="mt-1 text-sm text-slate-600">
                                            Catálogo global. Las líneas nuevas
                                            requieren curvas estándar para
                                            comparar indicadores.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        className={primaryButtonClassName}
                                        onClick={() => openDialog("line")}
                                        disabled={saving}
                                    >
                                        Crear línea
                                    </button>
                                </div>
                                {lines.length === 0 ? (
                                    <div
                                        className={`${cardClassName} p-6 text-sm text-slate-600`}
                                    >
                                        No hay líneas genéticas registradas.
                                    </div>
                                ) : (
                                    <ul className="grid gap-4 lg:grid-cols-2">
                                        {lines.map((line) => (
                                            <li
                                                key={line.linea_id}
                                                className={`${cardClassName} flex flex-wrap items-center justify-between gap-4 p-5`}
                                            >
                                                <div>
                                                    <p className="text-xs font-bold uppercase tracking-wide text-olive-dark">
                                                        ID {line.linea_id}
                                                    </p>
                                                    <h3 className="mt-1 font-bold text-slate-900">
                                                        {line.nombre}
                                                    </h3>
                                                    <p className="mt-1 text-sm text-slate-600">
                                                        {line.tipo_produccion ===
                                                        "ENGORDE"
                                                            ? "Engorde"
                                                            : "Postura"}
                                                    </p>
                                                </div>
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        className={
                                                            secondaryButtonClassName
                                                        }
                                                        onClick={() =>
                                                            openDialog(
                                                                "line",
                                                                line,
                                                            )
                                                        }
                                                        disabled={saving}
                                                    >
                                                        Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={
                                                            secondaryButtonClassName
                                                        }
                                                        onClick={() =>
                                                            deleteCatalogItem(
                                                                "line",
                                                                line,
                                                            )
                                                        }
                                                        disabled={saving}
                                                        aria-label={`Eliminar línea genética ${line.nombre}`}
                                                    >
                                                        Eliminar
                                                    </button>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>

                            <section
                                aria-labelledby="food-heading"
                                className="space-y-4"
                            >
                                <div className="flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <h2
                                            id="food-heading"
                                            className="text-xl font-bold text-slate-900"
                                        >
                                            Lotes de alimento
                                        </h2>
                                        <p className="mt-1 text-sm text-slate-600">
                                            Catálogo global disponible en los
                                            registros diarios de todas las
                                            fincas.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        className={primaryButtonClassName}
                                        onClick={() => openDialog("food")}
                                        disabled={saving}
                                    >
                                        Crear lote de alimento
                                    </button>
                                </div>
                                {foodLots.length === 0 ? (
                                    <div
                                        className={`${cardClassName} p-6 text-sm text-slate-600`}
                                    >
                                        No hay lotes de alimento registrados.
                                    </div>
                                ) : (
                                    <ul className="grid gap-4 lg:grid-cols-2">
                                        {foodLots.map((foodLot) => (
                                            <li
                                                key={foodLot.lote_alimento_id}
                                                className={`${cardClassName} flex flex-wrap items-center justify-between gap-4 p-5`}
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold uppercase tracking-wide text-olive-dark">
                                                        {
                                                            foodLot.lote_alimento_id
                                                        }
                                                    </p>
                                                    <h3 className="mt-1 font-bold text-slate-900">
                                                        {foodPhases[
                                                            foodLot
                                                                .fase_nutricional
                                                        ] ??
                                                            foodLot.fase_nutricional}
                                                    </h3>
                                                    <p className="mt-1 text-sm text-slate-600">
                                                        {foodLot.proveedor ||
                                                            "Proveedor no especificado"}
                                                    </p>
                                                    <p className="mt-1 text-sm text-slate-600">
                                                        Fabricación:{" "}
                                                        {foodLot.fecha_fabricacion
                                                            ? formatDate(
                                                                  foodLot.fecha_fabricacion,
                                                              )
                                                            : "Sin fecha"}
                                                    </p>
                                                </div>
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        className={
                                                            secondaryButtonClassName
                                                        }
                                                        onClick={() =>
                                                            openDialog(
                                                                "food",
                                                                foodLot,
                                                            )
                                                        }
                                                        disabled={saving}
                                                    >
                                                        Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={
                                                            secondaryButtonClassName
                                                        }
                                                        onClick={() =>
                                                            deleteCatalogItem(
                                                                "food",
                                                                foodLot,
                                                            )
                                                        }
                                                        disabled={saving}
                                                        aria-label={`Eliminar lote de alimento ${foodLot.lote_alimento_id}`}
                                                    >
                                                        Eliminar
                                                    </button>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        </div>
                    )
                )}

                <FormDialog
                    open={Boolean(dialog)}
                    hasUnsavedChanges={formDirty && !saving}
                    onClose={closeDialog}
                    title={`${dialog?.record ? "Editar" : "Crear"} ${
                        dialog?.type === "house"
                            ? "galpón"
                            : dialog?.type === "line"
                              ? "línea genética"
                              : "lote de alimento"
                    }`}
                    description={
                        dialog?.type === "line" || dialog?.type === "food"
                            ? "Este catálogo es global y el cambio se reflejará en todas las fincas."
                            : "Los galpones pertenecen únicamente a esta finca."
                    }
                >
                    {dialog && (
                        <form
                            className="grid gap-4 sm:grid-cols-2"
                            onSubmit={handleSubmit}
                        >
                            {formError && (
                                <p
                                    role="alert"
                                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:col-span-2"
                                >
                                    {formError}
                                </p>
                            )}
                            {dialog.type === "house" && (
                                <>
                                    <label className={fieldLabelClassName}>
                                        Código del galpón
                                        <input
                                            className={inputClassName}
                                            name="codigo_galpon"
                                            maxLength="30"
                                            required
                                            value={form.codigo_galpon}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Área (m²)
                                        <input
                                            className={inputClassName}
                                            name="area_m2"
                                            type="number"
                                            min="0.01"
                                            max="999999.99"
                                            step="0.01"
                                            required
                                            value={form.area_m2}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Capacidad de aves
                                        <input
                                            className={inputClassName}
                                            name="capacidad_aves"
                                            type="number"
                                            min="1"
                                            step="1"
                                            required
                                            value={form.capacidad_aves}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Estado
                                        <select
                                            className={inputClassName}
                                            name="estado"
                                            value={form.estado}
                                            onChange={updateField}
                                        >
                                            {Object.entries(houseStates).map(
                                                ([value, label]) => (
                                                    <option
                                                        key={value}
                                                        value={value}
                                                    >
                                                        {label}
                                                    </option>
                                                ),
                                            )}
                                        </select>
                                    </label>
                                </>
                            )}
                            {dialog.type === "line" && (
                                <>
                                    <label
                                        className={`${fieldLabelClassName} sm:col-span-2`}
                                    >
                                        Nombre
                                        <input
                                            className={inputClassName}
                                            name="nombre"
                                            maxLength="80"
                                            required
                                            value={form.nombre}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label
                                        className={`${fieldLabelClassName} sm:col-span-2`}
                                    >
                                        Tipo de producción
                                        <select
                                            className={inputClassName}
                                            name="tipo_produccion"
                                            value={form.tipo_produccion}
                                            onChange={updateField}
                                        >
                                            <option value="ENGORDE">
                                                Engorde
                                            </option>
                                            <option value="POSTURA">
                                                Postura
                                            </option>
                                        </select>
                                    </label>
                                </>
                            )}
                            {dialog.type === "food" && (
                                <>
                                    {dialog.record ? (
                                        <p className="text-sm text-slate-600 sm:col-span-2">
                                            Identificador:{" "}
                                            <strong>
                                                {dialog.record.lote_alimento_id}
                                            </strong>
                                        </p>
                                    ) : (
                                        <label
                                            className={`${fieldLabelClassName} sm:col-span-2`}
                                        >
                                            Identificador del lote
                                            <input
                                                className={inputClassName}
                                                name="lote_alimento_id"
                                                maxLength="30"
                                                required
                                                value={form.lote_alimento_id}
                                                onChange={updateField}
                                            />
                                        </label>
                                    )}
                                    <label className={fieldLabelClassName}>
                                        Fase nutricional
                                        <select
                                            className={inputClassName}
                                            name="fase_nutricional"
                                            value={form.fase_nutricional}
                                            onChange={updateField}
                                        >
                                            {Object.entries(foodPhases).map(
                                                ([value, label]) => (
                                                    <option
                                                        key={value}
                                                        value={value}
                                                    >
                                                        {label}
                                                    </option>
                                                ),
                                            )}
                                        </select>
                                    </label>
                                    <label className={fieldLabelClassName}>
                                        Proveedor
                                        <input
                                            className={inputClassName}
                                            name="proveedor"
                                            maxLength="80"
                                            value={form.proveedor ?? ""}
                                            onChange={updateField}
                                        />
                                    </label>
                                    <label
                                        className={`${fieldLabelClassName} sm:col-span-2`}
                                    >
                                        Fecha de fabricación
                                        <input
                                            className={inputClassName}
                                            name="fecha_fabricacion"
                                            type="date"
                                            value={form.fecha_fabricacion ?? ""}
                                            onChange={updateField}
                                        />
                                    </label>
                                </>
                            )}
                            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:col-span-2 sm:flex-row sm:justify-end">
                                <button
                                    className={secondaryButtonClassName}
                                    type="button"
                                    data-dialog-close
                                    onClick={closeDialog}
                                    disabled={saving}
                                >
                                    Cancelar
                                </button>
                                <button
                                    className={primaryButtonClassName}
                                    type="submit"
                                    disabled={saving}
                                >
                                    {saving ? "Guardando..." : "Guardar"}
                                </button>
                            </div>
                        </form>
                    )}
                </FormDialog>
            </PageLayout>
        </>
    );
}
