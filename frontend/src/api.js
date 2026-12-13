let csrfToken = null;
let sessionExpiredHandler = null;

export class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

export class NetworkError extends Error {
    constructor(message = "No fue posible conectar con el servidor.") {
        super(message);
        this.name = "NetworkError";
    }
}

export class SessionExpiredError extends ApiError {
    constructor(message) {
        super(message, 401);
        this.name = "SessionExpiredError";
    }
}

export function registerSessionExpiredHandler(handler) {
    sessionExpiredHandler = handler;
    return () => {
        if (sessionExpiredHandler === handler) {
            sessionExpiredHandler = null;
        }
    };
}

async function request(path, options = {}) {
    const headers = new Headers(options.headers ?? {});
    if (options.body) {
        headers.set("Content-Type", "application/json");
    }
    if (
        csrfToken &&
        ["POST", "PATCH", "PUT", "DELETE"].includes(options.method ?? "GET")
    ) {
        headers.set("X-CSRF-Token", csrfToken);
    }

    let response;
    try {
        response = await fetch(path, {
            ...options,
            headers,
            credentials: "include",
        });
    } catch (error) {
        if (error?.name === "AbortError") {
            throw error;
        }
        throw new NetworkError();
    }
    const payload = await response.json().catch(() => ({}));

    const isLoginRequest =
        path === "/api/auth/login" && (options.method ?? "GET") === "POST";
    if (response.status === 401 && !isLoginRequest) {
        csrfToken = null;
        const error = new SessionExpiredError(
            payload.error ?? "La sesión expiró. Inicia sesión nuevamente.",
        );
        sessionExpiredHandler?.(error);
        throw error;
    }

    if (!response.ok) {
        throw new ApiError(
            payload.error ?? `Error HTTP ${response.status}`,
            response.status,
        );
    }

    if (payload.csrf_token) {
        csrfToken = payload.csrf_token;
    }
    return payload;
}

export const api = {
    async login(email, password) {
        csrfToken = null;
        const csrf = await request("/api/auth/csrf");
        csrfToken = csrf.csrf_token;
        return request("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password }),
        });
    },
    currentUser: (options = {}) => request("/api/auth/me", options),
    logout: async () => {
        try {
            return await request("/api/auth/logout", { method: "POST" });
        } finally {
            csrfToken = null;
        }
    },
    finca: (options = {}) => request("/api/fincas", options),
    lots: (fincaId, options = {}) =>
        request(`/api/fincas/${fincaId}/lotes`, options),
    foodLots: (fincaId, options = {}) =>
        request(`/api/fincas/${fincaId}/lotes-alimento`, options),
    galpones: (fincaId) => request(`/api/fincas/${fincaId}/galpones`),
    adminHouses: (fincaId) =>
        request(`/api/fincas/${fincaId}/galpones/gestion`),
    createHouse: (fincaId, house) =>
        request(`/api/fincas/${fincaId}/galpones`, {
            method: "POST",
            body: JSON.stringify(house),
        }),
    updateHouse: (fincaId, houseId, house) =>
        request(`/api/fincas/${fincaId}/galpones/${houseId}`, {
            method: "PATCH",
            body: JSON.stringify(house),
        }),
    geneticLines: (fincaId) =>
        request(`/api/fincas/${fincaId}/lineas-geneticas`),
    createGeneticLine: (fincaId, line) =>
        request(`/api/fincas/${fincaId}/lineas-geneticas`, {
            method: "POST",
            body: JSON.stringify(line),
        }),
    updateGeneticLine: (fincaId, lineId, line) =>
        request(`/api/fincas/${fincaId}/lineas-geneticas/${lineId}`, {
            method: "PATCH",
            body: JSON.stringify(line),
        }),
    deleteGeneticLine: (fincaId, lineId) =>
        request(`/api/fincas/${fincaId}/lineas-geneticas/${lineId}`, {
            method: "DELETE",
        }),
    createFoodLot: (fincaId, foodLot) =>
        request(`/api/fincas/${fincaId}/lotes-alimento`, {
            method: "POST",
            body: JSON.stringify(foodLot),
        }),
    updateFoodLot: (fincaId, foodLotId, foodLot) =>
        request(
            `/api/fincas/${fincaId}/lotes-alimento/${encodeURIComponent(foodLotId)}`,
            {
                method: "PATCH",
                body: JSON.stringify(foodLot),
            },
        ),
    deleteFoodLot: (fincaId, foodLotId) =>
        request(
            `/api/fincas/${fincaId}/lotes-alimento/${encodeURIComponent(foodLotId)}`,
            { method: "DELETE" },
        ),
    createLot: (fincaId, lot) =>
        request(`/api/fincas/${fincaId}/lotes`, {
            method: "POST",
            body: JSON.stringify(lot),
        }),
    closeLot: (fincaId, lotId) =>
        request(`/api/fincas/${fincaId}/lotes/${lotId}`, {
            method: "PATCH",
            body: JSON.stringify({ estado: "CERRADO" }),
        }),
    actionPlans: (fincaId, options = {}) =>
        request(`/api/fincas/${fincaId}/planes-accion`, options),
    createActionPlan: (fincaId, plan) =>
        request(`/api/fincas/${fincaId}/planes-accion`, {
            method: "POST",
            body: JSON.stringify(plan),
        }),
    updateActionPlan: (fincaId, planId, estado) =>
        request(`/api/fincas/${fincaId}/planes-accion/${planId}`, {
            method: "PATCH",
            body: JSON.stringify({ estado }),
        }),
    indicators: (fincaId, lotId) =>
        request(`/api/fincas/${fincaId}/lotes/${lotId}/indicadores`),
    deviations: (fincaId, lotId, options = {}) =>
        request(`/api/fincas/${fincaId}/lotes/${lotId}/desviaciones`, options),
    weighings: (fincaId, lotId, options = {}) =>
        request(`/api/fincas/${fincaId}/lotes/${lotId}/pesajes`, options),
    createWeighing: (fincaId, lotId, record) =>
        request(`/api/fincas/${fincaId}/lotes/${lotId}/pesajes`, {
            method: "POST",
            body: JSON.stringify(record),
        }),
    updateWeighing: (fincaId, lotId, recordId, record) =>
        request(
            `/api/fincas/${fincaId}/lotes/${lotId}/pesajes/${encodeURIComponent(recordId)}`,
            {
                method: "PATCH",
                body: JSON.stringify(record),
            },
        ),
    cancelWeighing: (fincaId, lotId, recordId) =>
        request(
            `/api/fincas/${fincaId}/lotes/${lotId}/pesajes/${encodeURIComponent(recordId)}`,
            { method: "DELETE" },
        ),
    events: (fincaId, lotId, options = {}) =>
        request(
            `/api/fincas/${fincaId}/lotes/${lotId}/eventos-sanitarios`,
            options,
        ),
    createEvent: (fincaId, lotId, record) =>
        request(`/api/fincas/${fincaId}/lotes/${lotId}/eventos-sanitarios`, {
            method: "POST",
            body: JSON.stringify(record),
        }),
    updateEvent: (fincaId, lotId, recordId, record) =>
        request(
            `/api/fincas/${fincaId}/lotes/${lotId}/eventos-sanitarios/${encodeURIComponent(recordId)}`,
            {
                method: "PATCH",
                body: JSON.stringify(record),
            },
        ),
    cancelEvent: (fincaId, lotId, recordId) =>
        request(
            `/api/fincas/${fincaId}/lotes/${lotId}/eventos-sanitarios/${encodeURIComponent(recordId)}`,
            { method: "DELETE" },
        ),
    users: (fincaId) => request(`/api/fincas/${fincaId}/usuarios`),
    createWorker: (fincaId, worker) =>
        request(`/api/fincas/${fincaId}/usuarios`, {
            method: "POST",
            body: JSON.stringify(worker),
        }),
    setUserActive: (fincaId, userId, active) =>
        request(`/api/fincas/${fincaId}/usuarios/${userId}`, {
            method: "PATCH",
            body: JSON.stringify({ activo: active }),
        }),
    createDailyRecord: (fincaId, lotId, record) =>
        request(`/api/fincas/${fincaId}/lotes/${lotId}/registros-diarios`, {
            method: "POST",
            body: JSON.stringify(record),
        }),
    updateDailyRecord: (fincaId, lotId, recordId, record) =>
        request(
            `/api/fincas/${fincaId}/lotes/${lotId}/registros-diarios/${encodeURIComponent(recordId)}`,
            {
                method: "PATCH",
                body: JSON.stringify(record),
            },
        ),
    cancelDailyRecord: (fincaId, lotId, recordId) =>
        request(
            `/api/fincas/${fincaId}/lotes/${lotId}/registros-diarios/${encodeURIComponent(recordId)}`,
            { method: "DELETE" },
        ),
    dailyRecords: (fincaId, lotId, options = {}) =>
        request(
            `/api/fincas/${fincaId}/lotes/${lotId}/registros-diarios`,
            options,
        ),
    jarvisContext: (fincaId) => request(`/api/fincas/${fincaId}/jarvis-context`),
    recommendations: (fincaId) =>
        request(`/api/fincas/${fincaId}/recomendaciones-ia`),
    createRecommendation: (fincaId, payload) =>
        request(`/api/fincas/${fincaId}/recomendaciones-ia`, {
            method: "POST",
            body: JSON.stringify(payload),
        }),
    toggleRecommendation: (fincaId, recId, applied) =>
        request(`/api/fincas/${fincaId}/recomendaciones-ia/${recId}`, {
            method: "PATCH",
            body: JSON.stringify({ aplicada_por_finca: applied }),
        }),
};
