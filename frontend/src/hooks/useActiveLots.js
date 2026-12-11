import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";

export default function useActiveLots(
    fincaId,
    { initialLotId = "", includeClosed = false } = {},
) {
    const [allLots, setAllLots] = useState([]);
    const [lotId, setLotId] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [storageError, setStorageError] = useState("");
    const requestController = useRef(null);
    const preferredLotId = initialLotId == null ? "" : String(initialLotId);
    const storageKey = `avicola-pis:active-lot:${fincaId}`;

    const fetchLots = useCallback(
        async (signal) => {
            const { data } = await api.lots(fincaId, { signal });
            if (signal.aborted) return data;

            const activeLots = data.filter((lot) => lot.estado === "ACTIVO");
            const selectableLots = includeClosed ? data : activeLots;
            let rememberedLotId = "";
            try {
                rememberedLotId = window.localStorage.getItem(storageKey) ?? "";
                setStorageError("");
            } catch {
                setStorageError(
                    "No se pudo leer el lote recordado en este dispositivo.",
                );
            }
            setAllLots(data);
            setLotId((currentLotId) => {
                if (
                    preferredLotId &&
                    selectableLots.some(
                        (lot) => String(lot.lote_id) === preferredLotId,
                    )
                ) {
                    return preferredLotId;
                }
                if (
                    selectableLots.some(
                        (lot) => String(lot.lote_id) === currentLotId,
                    )
                ) {
                    return currentLotId;
                }
                if (
                    rememberedLotId &&
                    selectableLots.some(
                        (lot) => String(lot.lote_id) === rememberedLotId,
                    )
                ) {
                    return rememberedLotId;
                }
                return String(
                    activeLots[0]?.lote_id ?? selectableLots[0]?.lote_id ?? "",
                );
            });
            return data;
        },
        [fincaId, includeClosed, preferredLotId, storageKey],
    );

    useEffect(() => {
        const controller = new AbortController();
        requestController.current = controller;
        setLoading(true);
        setError("");

        fetchLots(controller.signal)
            .catch((requestError) => {
                if (!controller.signal.aborted) {
                    setError(requestError.message);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                    requestController.current = null;
                }
            });

        return () => {
            requestController.current?.abort();
            requestController.current = null;
        };
    }, [fetchLots]);

    useEffect(() => {
        if (!lotId) return;

        try {
            window.localStorage.setItem(storageKey, lotId);
            setStorageError("");
        } catch {
            setStorageError(
                "No se pudo guardar el lote seleccionado en este dispositivo.",
            );
        }
    }, [lotId, storageKey]);

    const refreshLots = useCallback(async () => {
        requestController.current?.abort();
        const controller = new AbortController();
        requestController.current = controller;
        setLoading(true);
        setError("");

        try {
            return await fetchLots(controller.signal);
        } catch (requestError) {
            if (!controller.signal.aborted) {
                setError(requestError.message);
            }
            throw requestError;
        } finally {
            if (requestController.current === controller) {
                setLoading(false);
                requestController.current = null;
            }
        }
    }, [fetchLots]);

    const activeLots = allLots.filter((lot) => lot.estado === "ACTIVO");
    const lots = includeClosed ? allLots : activeLots;
    const selectedLot = lots.find(
        (lot) => String(lot.lote_id) === String(lotId),
    );

    return {
        lots,
        lotId,
        setLotId,
        selectedLot,
        loading,
        error,
        storageError,
        refreshLots,
    };
}
