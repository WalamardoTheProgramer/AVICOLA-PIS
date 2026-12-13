const BRIDGE_BASE =
    import.meta.env.VITE_JARVIS_BRIDGE_URL || "http://127.0.0.1:8766";

async function bridgeRequest(path, options = {}) {
    const isFormData = options.body instanceof FormData;
    const headers = new Headers(options.headers ?? {});
    if (options.body && !isFormData && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 60000;
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(`${BRIDGE_BASE}${path}`, {
            ...options,
            headers,
            signal: controller.signal,
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(
                payload.error ?? `Error JARVIS Bridge HTTP ${response.status}`,
            );
        }
        return payload;
    } finally {
        window.clearTimeout(timer);
    }
}

export const jarvisBridge = {
    baseUrl: BRIDGE_BASE,
    health: () => bridgeRequest("/api/health", { timeoutMs: 4000 }),
    tools: () => bridgeRequest("/api/tools", { timeoutMs: 6000 }),
    executeTool: (name, parameters = {}, farmContext = null) =>
        bridgeRequest("/api/tools/execute", {
            method: "POST",
            timeoutMs: 90000,
            body: JSON.stringify({
                name,
                parameters,
                farm_context: farmContext,
            }),
        }),
    chat: ({
        message,
        history,
        farmContext,
        attachments,
        tts,
        voice,
        fishModelId,
        jarvisMode = "avicola",
    }) =>
        bridgeRequest("/api/chat", {
            method: "POST",
            timeoutMs: 120000,
            body: JSON.stringify({
                message,
                history,
                farm_context: farmContext,
                attachments,
                tts,
                voice,
                fish_model_id: fishModelId,
                jarvis_mode: jarvisMode,
            }),
        }),
    tts: (text, voice, fishModelId) =>
        bridgeRequest("/api/tts", {
            method: "POST",
            timeoutMs: 30000,
            body: JSON.stringify({
                text,
                voice,
                fish_model_id: fishModelId,
            }),
        }),
    voices: () => bridgeRequest("/api/voices", { timeoutMs: 4000 }),
    setVoiceConfig: (voice, fishModelId) =>
        bridgeRequest("/api/voices", {
            method: "POST",
            timeoutMs: 6000,
            body: JSON.stringify({
                voice,
                fish_model_id: fishModelId,
            }),
        }),
    cloneVoice: (file, title, transcript = "") => {
        const formData = new FormData();
        formData.append("audio", file);
        formData.append("title", title);
        if (transcript) formData.append("transcript", transcript);
        return bridgeRequest("/api/voices/clone", {
            method: "POST",
            timeoutMs: 60000,
            body: formData,
        });
    },
    system: () => bridgeRequest("/api/system", { timeoutMs: 4000 }),
    memory: () => bridgeRequest("/api/memory", { timeoutMs: 4000 }),
    saveMemory: (category, key, value) =>
        bridgeRequest("/api/memory", {
            method: "POST",
            body: JSON.stringify({ category, key, value }),
        }),
    deleteMemory: (payload) =>
        bridgeRequest("/api/memory", {
            method: "DELETE",
            body: JSON.stringify(payload),
        }),
    protocols: () => bridgeRequest("/api/protocols", { timeoutMs: 4000 }),
    saveProtocol: (name, instructions) =>
        bridgeRequest("/api/protocols", {
            method: "POST",
            body: JSON.stringify({ name, instructions }),
        }),
    deleteProtocol: (name) =>
        bridgeRequest("/api/protocols", {
            method: "DELETE",
            body: JSON.stringify({ name }),
        }),
    rules: () => bridgeRequest("/api/rules", { timeoutMs: 4000 }),
    aiConfig: () => bridgeRequest("/api/ai-config", { timeoutMs: 4000 }),
    saveAiConfig: (payload) =>
        bridgeRequest("/api/ai-config", {
            method: "POST",
            timeoutMs: 6000,
            body: JSON.stringify(payload),
        }),
    uploadDocument: (file) => {
        const formData = new FormData();
        formData.append("file", file);
        return bridgeRequest("/api/upload", {
            method: "POST",
            timeoutMs: 30000,
            body: formData,
        });
    },
};
