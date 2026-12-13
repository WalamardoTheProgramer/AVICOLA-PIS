import { useEffect, useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";
import ActionPlanDialogs from "../components/ActionPlanDialogs.jsx";
import ActionPlanList from "../components/ActionPlanList.jsx";
import {
    RetryButton,
    SkeletonBlock,
    SkeletonStatus,
} from "../components/LoadingSkeleton.jsx";
import MascotNote from "../components/MascotNote.jsx";
import PageLayout, {
    cardClassName,
    primaryButtonClassName,
} from "../components/PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { api } from "../api.js";
import useActiveLots from "../hooks/useActiveLots.js";
import { localDateValue } from "../utils/localDateValue.js";
import { useToast } from "../context/ToastContext.jsx";

const STATUSES = ["PENDIENTE", "EN_PROGRESO", "COMPLETADO", "CANCELADO"];

const statusLabels = {
    PENDIENTE: "Pendiente",
    EN_PROGRESO: "En progreso",
    COMPLETADO: "Completado",
    CANCELADO: "Cancelado",
};

const priorityLabels = {
    BAJA: "Baja",
    MEDIA: "Media",
    ALTA: "Alta",
    CRITICA: "Crítica",
};

function emptyForm() {
    return {
        lote_id: "",
        responsable_usuario_id: "",
        titulo: "",
        descripcion: "",
        prioridad: "MEDIA",
        fecha_limite: localDateValue(),
    };
}

export default function ActionPlansPage() {
    const { user } = useSession();
    const { showToast } = useToast();
    const [plans, setPlans] = useState([]);
    const [formBaseline, setFormBaseline] = useState(emptyForm);
    const [form, setForm] = useState(formBaseline);
    const {
        lots,
        loading: loadingLots,
        error: lotsError,
        storageError: lotStorageError,
        refreshLots,
    } = useActiveLots(user.finca_id);
    const [responsibles, setResponsibles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [retryKey, setRetryKey] = useState(0);
    const [saving, setSaving] = useState(false);
    const [updatingPlanId, setUpdatingPlanId] = useState(null);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);
    const [nextStatus, setNextStatus] = useState("");
    const [pageError, setPageError] = useState("");
    const [formError, setFormError] = useState("");
    const [statusFilter, setStatusFilter] = useState("TODOS");
    const [overdueOnly, setOverdueOnly] = useState(false);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setPageError("");
        api.actionPlans(user.finca_id)
            .then((planResult) => {
                if (!active) return;
                setPlans(planResult.data);
                setResponsibles(planResult.responsables);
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

    const pageLoading = loading || loadingLots;
    const createFormDirty = Object.keys(formBaseline).some(
        (field) => form[field] !== formBaseline[field],
    );
    const statusFormDirty =
        editingPlan !== null && nextStatus !== editingPlan.estado;
    const today = localDateValue();
    const filteredPlans = plans.filter((plan) => {
        const statusMatches =
            statusFilter === "TODOS" || plan.estado === statusFilter;
        const isOverdue =
            plan.fecha_limite < today &&
            !["COMPLETADO", "CANCELADO"].includes(plan.estado);
        return statusMatches && (!overdueOnly || isOverdue);
    });

    function retryLots() {
        refreshLots().catch(() => {});
    }

    async function handleCreate(event) {
        event.preventDefault();
        setFormError("");
        if (!form.titulo.trim() || !form.descripcion.trim()) {
            setFormError("El título y la descripción son obligatorios.");
            return;
        }
        setSaving(true);
        try {
            const { data } = await api.createActionPlan(user.finca_id, {
                ...form,
                lote_id: Number(form.lote_id),
            });
            setPlans((currentPlans) => [data, ...currentPlans]);
            const nextForm = emptyForm();
            setFormBaseline(nextForm);
            setForm(nextForm);
            setCreateDialogOpen(false);
            showToast("El plan de acción se creó correctamente.");
        } catch (requestError) {
            setFormError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleStatusChange(plan, estado) {
        setFormError("");
        setUpdatingPlanId(plan.plan_id);
        try {
            await api.updateActionPlan(user.finca_id, plan.plan_id, estado);
            setPlans((currentPlans) =>
                currentPlans.map((currentPlan) =>
                    String(currentPlan.plan_id) === String(plan.plan_id)
                        ? { ...currentPlan, estado }
                        : currentPlan,
                ),
            );
            setEditingPlan(null);
            showToast("El estado del plan se actualizó.");
        } catch (requestError) {
            setFormError(requestError.message);
        } finally {
            setUpdatingPlanId(null);
        }
    }

    return (
        <>
            <AppNavigation />
            <PageLayout
                eyebrow="Seguimiento"
                title="Planes de acción"
                description="Asigna tareas a tu equipo y consulta su avance en un solo lugar."
                aside={
                    <MascotNote message="Cada responsable puede actualizar el estado de sus tareas." />
                }
            >
                {pageError && (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        <span>
                            No se pudieron cargar los planes: {pageError}
                        </span>
                        <RetryButton
                            onClick={() =>
                                setRetryKey((current) => current + 1)
                            }
                        />
                    </div>
                )}
                {lotsError && (
                    <div
                        role="alert"
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                        <span>
                            No se pudieron cargar los lotes: {lotsError}
                        </span>
                        <RetryButton onClick={retryLots} />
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
                {pageLoading && (
                    <SkeletonStatus
                        label="Cargando tarjetas de planes de acción"
                        className="grid gap-4 lg:grid-cols-2"
                    >
                        {[0, 1].map((item) => (
                            <article
                                key={item}
                                className={`${cardClassName} p-5 sm:p-6`}
                            >
                                <SkeletonBlock className="h-4 w-20" />
                                <SkeletonBlock className="mt-2 h-6 w-48" />
                                <SkeletonBlock className="mt-4 h-4 w-full" />
                                <SkeletonBlock className="mt-2 h-4 w-4/5" />
                                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                                    <SkeletonBlock className="h-10 w-full" />
                                    <SkeletonBlock className="h-10 w-full" />
                                </div>
                            </article>
                        ))}
                    </SkeletonStatus>
                )}
                {user.rol === "ADMINISTRADOR" &&
                    !pageLoading &&
                    !pageError &&
                    !lotsError && (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-sm text-slate-600">
                                Consulta las tareas y el estado de seguimiento
                                del equipo.
                            </p>
                            <button
                                type="button"
                                className={primaryButtonClassName}
                                onClick={() => {
                                    setFormError("");
                                    setCreateDialogOpen(true);
                                }}
                            >
                                Crear plan
                            </button>
                        </div>
                    )}
                <ActionPlanDialogs
                    createOpen={createDialogOpen}
                    createHasUnsavedChanges={createFormDirty}
                    onCloseCreate={() => {
                        if (!saving) {
                            setFormError("");
                            setCreateDialogOpen(false);
                        }
                    }}
                    createForm={form}
                    onChangeCreate={(field, value) =>
                        setForm((current) => ({ ...current, [field]: value }))
                    }
                    lots={lots}
                    responsibles={responsibles}
                    priorities={["BAJA", "MEDIA", "ALTA", "CRITICA"]}
                    priorityLabels={priorityLabels}
                    onCreate={handleCreate}
                    saving={saving}
                    formError={formError}
                    statusOpen={Boolean(editingPlan)}
                    statusHasUnsavedChanges={statusFormDirty}
                    onCloseStatus={() => {
                        if (updatingPlanId === null) {
                            setFormError("");
                            setEditingPlan(null);
                        }
                    }}
                    editingPlan={editingPlan}
                    nextStatus={nextStatus}
                    onChangeStatus={setNextStatus}
                    statuses={STATUSES}
                    statusLabels={statusLabels}
                    updatingPlanId={updatingPlanId}
                    onUpdateStatus={() =>
                        handleStatusChange(editingPlan, nextStatus)
                    }
                />

                {!pageLoading &&
                    !pageError &&
                    !lotsError &&
                    plans.length === 0 && (
                        <section className={`${cardClassName} p-8 text-center`}>
                            <h2 className="text-lg font-bold text-slate-900">
                                Aún no hay planes de acción
                            </h2>
                            <p className="mt-2 text-sm text-slate-600">
                                {user.rol === "ADMINISTRADOR"
                                    ? "Crea el primer plan para organizar el seguimiento de la finca."
                                    : "Cuando te asignen una tarea, aparecerá aquí."}
                            </p>
                        </section>
                    )}
                {!pageLoading && plans.length > 0 && (
                    <ActionPlanList
                        plans={plans}
                        filteredPlans={filteredPlans}
                        statusFilter={statusFilter}
                        setStatusFilter={setStatusFilter}
                        overdueOnly={overdueOnly}
                        setOverdueOnly={setOverdueOnly}
                        statuses={STATUSES}
                        statusLabels={statusLabels}
                        priorityLabels={priorityLabels}
                        role={user.rol}
                        updatingPlanId={updatingPlanId}
                        onEditPlan={(plan) => {
                            setFormError("");
                            setNextStatus(plan.estado);
                            setEditingPlan(plan);
                        }}
                    />
                )}
            </PageLayout>
        </>
    );
}
