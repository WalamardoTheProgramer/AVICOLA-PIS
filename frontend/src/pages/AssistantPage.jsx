import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import AppNavigation from "../components/AppNavigation.jsx";
import AvicolaWorldExplorer from "../components/AvicolaWorldExplorer.jsx";
import JarvisChickenAvatar, {
    JARVIS_THEMES,
} from "../components/JarvisChickenAvatar.jsx";
import UnseenShowcaseGallery from "../components/UnseenShowcaseGallery.jsx";
import JarvisHologramModal from "../components/JarvisHologramModal.jsx";
import ExpandableMessageText from "../components/ExpandableMessageText.jsx";
import PageLayout, {
    cardClassName,
    inputClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "../components/PageLayout.jsx";
import { api } from "../api.js";
import { useJarvis } from "../context/JarvisContext.jsx";
import { useSession } from "../context/SessionContext.jsx";
import { jarvisBridge } from "../jarvisBridge.js";

const DOMAIN_LABELS = {
    all: "Todas",
    avicola: "Avícola PIS",
    core: "Núcleo JARVIS",
    web: "Consultas Web y Clima",
    productivity: "Archivos y Reportes",
    media: "Generación Visual",
};

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = String(reader.result || "");
            const idx = result.indexOf(",");
            resolve(idx >= 0 ? result.slice(idx + 1) : result);
        };
        reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
        reader.readAsDataURL(file);
    });
}

export default function AssistantPage() {
    const { user } = useSession();
    const {
        theme,
        setTheme,
        ttsEnabled,
        setTtsEnabled,
        voice,
        setVoice,
        fishModelId,
        setFishModelId,
        voicesList,
        fishModelsList,
        normalMode,
        toggleNormalMode,
        testVoice,
        liveMode,
        toggleLiveMode,
        jarvisState,
        audioLevel,
        messages,
        clearMessages,
        notice,
        bridgeStatus,
        refreshBridgeHealth,
        farmContext,
        refreshFarmContext,
        sendMessage,
        startListening,
        stopAllAudio,
        runToolDirect,
    } = useJarvis();

    const [activeTab, setActiveTab] = useState("chat");
    const [text, setText] = useState("");
    const [attachments, setAttachments] = useState([]);
    const [tools, setTools] = useState([]);
    const [domainFilter, setDomainFilter] = useState("all");
    const [toolSearch, setToolSearch] = useState("");
    const [selectedTool, setSelectedTool] = useState(null);
    const [toolParamsText, setToolParamsText] = useState("{}");
    const [toolOutput, setToolOutput] = useState("");
    const [runningTool, setRunningTool] = useState(false);

    const [memoryData, setMemoryData] = useState({});
    const [memForm, setMemForm] = useState({ category: "notes", key: "", value: "" });
    const [protocols, setProtocols] = useState({});
    const [protoForm, setProtoForm] = useState({ name: "", instructions: "" });
    const [recommendations, setRecommendations] = useState([]);
    const [aiConfig, setAiConfig] = useState(null);
    const [savingAi, setSavingAi] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);

    const chatEndRef = useRef(null);
    const fileInputRef = useRef(null);
    const palette = JARVIS_THEMES[theme] ?? JARVIS_THEMES.gold;

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const loadBridgeExtras = useCallback(async () => {
        try {
            const [toolsRes, memRes, protoRes, aiRes] = await Promise.all([
                jarvisBridge.tools().catch(() => null),
                jarvisBridge.memory().catch(() => null),
                jarvisBridge.protocols().catch(() => null),
                jarvisBridge.aiConfig().catch(() => null),
            ]);
            if (toolsRes?.tools) setTools(toolsRes.tools);
            if (memRes?.memory) setMemoryData(memRes.memory);
            if (protoRes?.protocols) setProtocols(protoRes.protocols);
            if (aiRes) setAiConfig(aiRes);
        } catch {
            // ignore
        }
    }, []);

    const loadRecommendations = useCallback(async () => {
        if (!user?.finca_id) return;
        try {
            const res = await api.recommendations(user.finca_id);
            setRecommendations(res.data || []);
        } catch {
            // ignore
        }
    }, [user?.finca_id]);

    useEffect(() => {
        loadBridgeExtras();
        loadRecommendations();
    }, [loadBridgeExtras, loadRecommendations]);

    const filteredTools = useMemo(() => {
        const q = toolSearch.trim().toLowerCase();
        return tools.filter((t) => {
            const matchDomain =
                domainFilter === "all" || t.domain === domainFilter;
            const matchQuery =
                !q ||
                t.name.toLowerCase().includes(q) ||
                t.description.toLowerCase().includes(q);
            return matchDomain && matchQuery;
        });
    }, [domainFilter, toolSearch, tools]);

    async function handleFileSelect(event) {
        const files = Array.from(event.target.files || []);
        if (!files.length) return;
        const next = [];
        for (const f of files.slice(0, 4)) {
            const b64 = await fileToBase64(f);
            next.push({
                name: f.name,
                mime: f.type || "application/octet-stream",
                data_b64: b64,
            });
        }
        setAttachments((prev) => [...prev, ...next].slice(0, 5));
        event.target.value = "";
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (!text.trim() && attachments.length === 0) return;
        const currentText = text;
        const currentFiles = attachments;
        setText("");
        setAttachments([]);
        await sendMessage(currentText, currentFiles);
        loadRecommendations();
    }

    function openToolRunner(tool) {
        setSelectedTool(tool);
        const props = tool.parameters?.properties || {};
        const template = {};
        for (const [k, schema] of Object.entries(props)) {
            if (schema?.type === "INTEGER" || schema?.type === "NUMBER") {
                template[k] = 0;
            } else if (schema?.type === "BOOLEAN") {
                template[k] = false;
            } else {
                template[k] = "";
            }
        }
        setToolParamsText(JSON.stringify(template, null, 2));
        setToolOutput("");
    }

    async function handleRunTool(event) {
        event.preventDefault();
        if (!selectedTool) return;
        setRunningTool(true);
        setToolOutput("");
        try {
            const parsed = toolParamsText.trim()
                ? JSON.parse(toolParamsText)
                : {};
            const res = await runToolDirect(selectedTool.name, parsed);
            setToolOutput(res.result || "Completado.");
            loadRecommendations();
        } catch (err) {
            setToolOutput(`Error: ${err.message}`);
        } finally {
            setRunningTool(false);
        }
    }

    async function handleSaveMemory(event) {
        event.preventDefault();
        if (!memForm.value.trim()) return;
        const res = await jarvisBridge.saveMemory(
            memForm.category,
            memForm.key,
            memForm.value,
        );
        setMemoryData(res.memory || {});
        setMemForm({ category: "notes", key: "", value: "" });
    }

    async function handleDeleteMemory(category, key) {
        const res = await jarvisBridge.deleteMemory({ category, key });
        setMemoryData(res.memory || {});
    }

    async function handleSaveProtocol(event) {
        event.preventDefault();
        if (!protoForm.name.trim() || !protoForm.instructions.trim()) return;
        const res = await jarvisBridge.saveProtocol(
            protoForm.name,
            protoForm.instructions,
        );
        setProtocols(res.protocols || {});
        setProtoForm({ name: "", instructions: "" });
    }

    async function handleDeleteProtocol(name) {
        const res = await jarvisBridge.deleteProtocol(name);
        setProtocols(res.protocols || {});
    }

    async function handleToggleRecommendation(rec) {
        await api.toggleRecommendation(
            user.finca_id,
            rec.recomendacion_id,
            !rec.aplicada_por_finca,
        );
        loadRecommendations();
    }

    const isListening = jarvisState === "listening";

    return (
        <>
            <JarvisHologramModal />
            <AppNavigation />
            <PageLayout
                eyebrow="Asistente Inteligente Avícola"
                title="JARVIS · Pollo Asistente Central"
                description="Control integral por voz y texto de la finca avícola, análisis zootécnicos, diagnósticos IA, reportes y consultas generales."
            >
                {/* SERENE ARCHITECTURAL STAGE WITH ANIMATED JARVIS CENTERPIECE */}
                <section className="relative overflow-hidden rounded-[2rem] border border-white/75 bg-white/52 p-6 text-ink shadow-[0_24px_60px_-28px_rgba(33,33,33,0.16)] backdrop-blur-md sm:p-9">
                    <div className="relative grid gap-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
                        <div className="flex flex-col items-center">
                            <JarvisChickenAvatar
                                state={jarvisState}
                                audioLevel={audioLevel}
                                theme={theme}
                                size="xl"
                                surface="light"
                                showStatus
                                onClick={() =>
                                    isListening ? stopAllAudio() : startListening()
                                }
                            />
                            <p className="mt-2 text-center text-[11px] font-medium text-ink/55">
                                Clic en el pollo para hablar
                            </p>
                        </div>

                        <div className="min-w-0 space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-ink/65">
                                            <span
                                                style={{ backgroundColor: palette.primary }}
                                                className="size-1.5 rounded-full"
                                            />
                                            {normalMode
                                                ? "Modo JARVIS Normal · Internet"
                                                : "Núcleo Neural Pollo-JARVIS"}
                                        </span>
                                        <span
                                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                                bridgeStatus.online
                                                    ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                                    : "border-red-300 bg-red-50 text-red-900"
                                            }`}
                                        >
                                            {bridgeStatus.online
                                                ? `En línea · ${bridgeStatus.toolsCount} funciones`
                                                : "Puente offline (puerto 8766)"}
                                        </span>
                                    </div>
                                    <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                                        {normalMode ? (
                                            <>
                                                Asistente{" "}
                                                <span className="font-editorial font-normal">
                                                    universal e internet
                                                </span>
                                            </>
                                        ) : farmContext?.finca?.nombre ? (
                                            <>
                                                Finca{" "}
                                                <span className="font-editorial font-normal">
                                                    {farmContext.finca.nombre}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                Operación integral{" "}
                                                <span className="font-editorial font-normal">
                                                    avícola
                                                </span>
                                            </>
                                        )}
                                    </h2>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setSettingsOpen((prev) => !prev)}
                                        aria-expanded={settingsOpen}
                                        className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                                            settingsOpen
                                                ? "border-ink bg-ink text-plaster"
                                                : "border-ink/18 bg-white/80 text-ink hover:border-ink hover:bg-white"
                                        }`}
                                    >
                                        {settingsOpen
                                            ? "Ocultar ajustes ✕"
                                            : "Ajustes de Voz e IA"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            refreshBridgeHealth();
                                            refreshFarmContext();
                                            loadBridgeExtras();
                                            loadRecommendations();
                                        }}
                                        className="rounded-full border border-ink/18 bg-white/80 px-4 py-2 text-xs font-semibold text-ink transition hover:border-ink hover:bg-white"
                                    >
                                        Sincronizar
                                    </button>
                                </div>
                            </div>

                            {/* Primary Presentation & Voice Controls */}
                            <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={toggleLiveMode}
                                    className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                                        liveMode
                                            ? "bg-red-600 text-white animate-pulse"
                                            : "bg-ink text-plaster hover:bg-olive hover:text-ink"
                                    }`}
                                >
                                    {liveMode
                                        ? "Detener Modo Vivo"
                                        : "Activar Modo Vivo"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        isListening ? stopAllAudio() : startListening()
                                    }
                                    className={`rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                                        isListening
                                            ? "border-red-400 bg-red-50 text-red-700 animate-pulse"
                                            : "border-ink/20 bg-white/80 text-ink hover:border-ink hover:bg-white"
                                    }`}
                                >
                                    {isListening ? "Escuchando… (Detener)" : "Orden por Voz"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveTab("chat");
                                        sendMessage("Jarvis, preséntate");
                                    }}
                                    className="rounded-full border border-ink/20 bg-cream/90 px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-ink hover:bg-cream"
                                >
                                    Preséntate (Feria) ↘
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setTtsEnabled(!ttsEnabled)}
                                    className="rounded-full border border-ink/15 bg-white/75 px-4 py-2.5 text-xs font-semibold text-ink/80 transition hover:border-ink hover:text-ink"
                                >
                                    {ttsEnabled ? "Voz: ON" : "Voz: OFF"}
                                </button>
                                {(isListening || jarvisState === "speaking" || jarvisState === "thinking" || liveMode) && (
                                    <button
                                        type="button"
                                        onClick={stopAllAudio}
                                        className="rounded-full border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                                    >
                                        Detener Audio
                                    </button>
                                )}
                            </div>

                            {/* Collapsible Technical Voice, Theme & AI Settings Drawer */}
                            <AnimatePresence initial={false}>
                                {settingsOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: "auto" }}
                                        exit={{ opacity: 0, height: 0 }}
                                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                                        className="overflow-hidden"
                                    >
                                        <div className="space-y-3 rounded-2xl border border-ink/12 bg-white/80 p-4 backdrop-blur-md">
                                            {/* Modo JARVIS normal Toggle */}
                                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 bg-plaster/80 px-3.5 py-2.5">
                                                <div>
                                                    <p className="text-xs font-bold text-ink">
                                                        Modo JARVIS normal
                                                    </p>
                                                    <p className="text-[11px] text-ink/65">
                                                        Cambia el aspecto de JARVIS y responde cualquier tema buscando en internet.
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    aria-pressed={normalMode}
                                                    onClick={toggleNormalMode}
                                                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                                                        normalMode
                                                            ? "bg-olive text-white shadow-xs"
                                                            : "border border-ink/20 bg-white text-ink hover:border-ink"
                                                    }`}
                                                >
                                                    {normalMode
                                                        ? "Modo JARVIS normal: ON"
                                                        : "Modo JARVIS normal"}
                                                </button>
                                            </div>

                                            {/* Aura Picker */}
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-xs font-bold uppercase tracking-wider text-ink/60">
                                                    Aura:
                                                </span>
                                                {Object.entries(JARVIS_THEMES).map(([key, pal]) => (
                                                    <button
                                                        key={key}
                                                        type="button"
                                                        onClick={() => setTheme(key)}
                                                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                                            theme === key
                                                                ? "border-ink bg-ink text-plaster"
                                                                : "border-ink/15 bg-white text-ink/75 hover:border-ink/40"
                                                        }`}
                                                    >
                                                        <span
                                                            style={{ backgroundColor: pal.primary }}
                                                            className="size-2.5 rounded-full"
                                                        />
                                                        {pal.label}
                                                    </button>
                                                ))}
                                            </div>

                                            {/* Voices & Fish Audio Clones */}
                                            <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
                                                <label className="grid min-w-0 gap-1 text-xs font-semibold text-ink/75">
                                                    Voz de JARVIS (9 voces)
                                                    <select
                                                        value={voice}
                                                        onChange={(e) => setVoice(e.target.value)}
                                                        className="w-full min-w-0 truncate rounded-xl border border-ink/15 bg-white px-3 py-2 text-xs font-medium text-ink outline-none focus:border-ink"
                                                    >
                                                        {voicesList.map((v) => (
                                                            <option key={v.id} value={v.id}>
                                                                {v.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>

                                                {voice === "fish_audio" ? (
                                                    <label className="grid min-w-0 gap-1 text-xs font-semibold text-ink/75">
                                                        Modelo Clon Fish Audio
                                                        <select
                                                            value={
                                                                fishModelsList.some(
                                                                    (m) => m.id === fishModelId,
                                                                )
                                                                    ? fishModelId
                                                                    : "custom"
                                                            }
                                                            onChange={(e) => {
                                                                if (e.target.value !== "custom") {
                                                                    setFishModelId(e.target.value);
                                                                }
                                                            }}
                                                            className="w-full min-w-0 truncate rounded-xl border border-ink/15 bg-white px-3 py-2 text-xs font-medium text-ink outline-none focus:border-ink"
                                                        >
                                                            {fishModelsList.map((m) => (
                                                                <option key={m.id} value={m.id}>
                                                                    {m.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </label>
                                                ) : (
                                                    <div className="min-w-0 truncate rounded-xl border border-ink/10 bg-plaster/70 px-3 py-2 text-xs text-ink/70">
                                                        {voicesList.find((v) => v.id === voice)
                                                            ?.description ||
                                                            "Voz neuronal de Gemini"}
                                                    </div>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={() => testVoice(voice, fishModelId)}
                                                    className="shrink-0 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-xs font-semibold text-plaster transition hover:bg-olive hover:text-ink"
                                                >
                                                    Probar Voz
                                                </button>
                                            </div>

                                            {/* AI Provider & Model */}
                                            {aiConfig && (
                                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                                    <label className="grid min-w-0 gap-1 text-xs font-semibold text-ink/75">
                                                        Proveedor de IA
                                                        <select
                                                            disabled={savingAi}
                                                            value={aiConfig.ai_provider}
                                                            onChange={async (e) => {
                                                                setSavingAi(true);
                                                                try {
                                                                    const updated =
                                                                        await jarvisBridge.saveAiConfig({
                                                                            ai_provider: e.target.value,
                                                                        });
                                                                    setAiConfig(updated);
                                                                } finally {
                                                                    setSavingAi(false);
                                                                }
                                                            }}
                                                            className="w-full min-w-0 truncate rounded-xl border border-ink/15 bg-white px-3 py-2 text-xs font-medium text-ink outline-none focus:border-ink"
                                                        >
                                                            <option value="gemini">
                                                                Gemini Directo (Google 2026)
                                                            </option>
                                                            <option value="openrouter">
                                                                OpenRouter (con respaldo automático Gemini)
                                                            </option>
                                                        </select>
                                                    </label>

                                                    <label className="grid min-w-0 gap-1 text-xs font-semibold text-ink/75">
                                                        {aiConfig.ai_provider === "openrouter"
                                                            ? "Modelo OpenRouter"
                                                            : "Modelo Gemini 2026"}
                                                        <select
                                                            disabled={savingAi}
                                                            value={
                                                                aiConfig.ai_provider === "openrouter"
                                                                    ? aiConfig.openrouter_model
                                                                    : aiConfig.gemini_model
                                                            }
                                                            onChange={async (e) => {
                                                                setSavingAi(true);
                                                                try {
                                                                    const payload =
                                                                        aiConfig.ai_provider === "openrouter"
                                                                            ? { openrouter_model: e.target.value }
                                                                            : { gemini_model: e.target.value };
                                                                    const updated =
                                                                        await jarvisBridge.saveAiConfig(payload);
                                                                    setAiConfig(updated);
                                                                } finally {
                                                                    setSavingAi(false);
                                                                }
                                                            }}
                                                            className="w-full min-w-0 truncate rounded-xl border border-ink/15 bg-white px-3 py-2 text-xs font-medium text-ink outline-none focus:border-ink"
                                                        >
                                                            {(aiConfig.ai_provider === "openrouter"
                                                                ? aiConfig.openrouter_models
                                                                : aiConfig.gemini_models
                                                            ).map((m) => (
                                                                <option key={m.id} value={m.id}>
                                                                    {m.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </label>
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Compact Farm & Voice Summary Strip */}
                            <div className="grid gap-2.5 sm:grid-cols-3">
                                <div className="rounded-2xl border border-ink/10 bg-white/70 px-4 py-2.5">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-ink/50">
                                        Lotes Activos
                                    </p>
                                    <p className="mt-0.5 text-sm font-bold text-ink">
                                        {farmContext?.lotes
                                            ? `${
                                                  farmContext.lotes.filter(
                                                      (l) => l.estado === "ACTIVO",
                                                  ).length
                                              } activos / ${farmContext.lotes.length} total`
                                            : "Sin lotes aún"}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-ink/10 bg-white/70 px-4 py-2.5">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-ink/50">
                                        Población Activa
                                    </p>
                                    <p className="mt-0.5 text-sm font-bold text-ink">
                                        {farmContext?.lotes
                                            ? `${new Intl.NumberFormat("es-CO").format(
                                                  farmContext.lotes
                                                      .filter((l) => l.estado === "ACTIVO")
                                                      .reduce(
                                                          (acc, l) =>
                                                              acc +
                                                              Number(l.poblacion_actual ?? 0),
                                                          0,
                                                      ),
                                              )} aves`
                                            : "0 aves"}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-ink/10 bg-white/70 px-4 py-2.5">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-ink/50">
                                        Protocolos / Voz
                                    </p>
                                    <p className="mt-0.5 text-sm font-bold text-ink">
                                        {Object.keys(protocols).length} protocolos ·{" "}
                                        {bridgeStatus.hasFishTts ? "Fish Clone" : "Web TTS"}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* TABS */}
                <nav
                    aria-label="Secciones de JARVIS"
                    className="flex flex-wrap gap-2"
                >
                    {[
                        { id: "chat", num: "01", label: "Chat y Voz Multimodal" },
                        {
                            id: "tools",
                            num: "02",
                            label: `Herramientas (${tools.length || 27})`,
                        },
                        {
                            id: "brain",
                            num: "03",
                            label: "Memoria, Protocolos y Diagnósticos IA",
                        },
                        {
                            id: "world",
                            num: "04",
                            label: "Ecosistema 3D",
                        },
                        {
                            id: "gallery",
                            num: "05",
                            label: "Galería",
                        },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-baseline gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all ${
                                activeTab === tab.id
                                    ? "bg-ink text-plaster shadow-sm"
                                    : "border border-ink/15 bg-white/80 text-ink/75 hover:border-ink hover:text-ink"
                            }`}
                        >
                            <span className="font-mono text-[10px] opacity-60">
                                {tab.num}
                            </span>
                            <span>{tab.label}</span>
                        </button>
                    ))}
                </nav>

                {/* TAB 1: CHAT */}
                {activeTab === "chat" && (
                    <section
                        className={`${cardClassName} flex min-h-[30rem] flex-col p-4 sm:p-6`}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div>
                                <h3 className="font-bold text-slate-900">
                                    Terminal de Comandos y Conversación JARVIS
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Ejecuta acciones en Gestión Avícola, analiza documentos o imágenes y responde consultas generales.
                                </p>
                            </div>
                            <button
                                className={secondaryButtonClassName}
                                type="button"
                                onClick={clearMessages}
                            >
                                Limpiar chat
                            </button>
                        </div>

                        <div className="my-3 flex flex-wrap gap-2">
                            {(normalMode
                                ? [
                                      "¿Qué noticias importantes hay hoy en tecnología?",
                                      "¿Cómo está el clima hoy?",
                                      "Explícame qué son los agujeros negros",
                                      "Busca en internet los últimos avances en IA",
                                  ]
                                : [
                                      "JARVIS, preséntate",
                                      "Genera un diagnóstico completo de mis lotes activos y guárdalo en recomendaciones IA",
                                      "Revisa las desviaciones recientes y dime qué medidas preventivas recomiendas",
                                      "Busca en la web las últimas recomendaciones de manejo para pollos de engorde",
                                  ]
                            ).map((prompt) => (
                                <button
                                    key={prompt}
                                    type="button"
                                    onClick={() => sendMessage(prompt)}
                                    className="rounded-full border border-slate-200 bg-cream/50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-olive hover:bg-cream"
                                >
                                    {prompt}
                                </button>
                            ))}
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto py-3 max-h-[28rem]">
                            {messages.map((message) => {
                                const isUser = message.role === "user";
                                return (
                                    <div
                                        key={message.id}
                                        className={`flex flex-col ${
                                            isUser ? "items-end" : "items-start"
                                        }`}
                                    >
                                        <div
                                            className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[80%] ${
                                                isUser
                                                    ? "rounded-br-sm bg-olive/30 text-slate-900"
                                                    : "rounded-bl-sm border border-slate-200 bg-slate-50 text-slate-900"
                                            }`}
                                        >
                                            <div className="mb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                                <span>
                                                    {isUser ? "Tú" : "JARVIS Pollo"}
                                                </span>
                                                {message.model && (
                                                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px]">
                                                        {message.model}
                                                    </span>
                                                )}
                                            </div>
                                            <ExpandableMessageText
                                                text={message.text}
                                                allowAskMore={
                                                    !isUser &&
                                                    message.id !== "jarvis-welcome"
                                                }
                                                onAskMore={() =>
                                                    sendMessage(
                                                        "Amplía y dame más detalles de tu respuesta anterior.",
                                                    )
                                                }
                                            />

                                            {message.toolCalls?.length > 0 && (
                                                <details className="mt-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs">
                                                    <summary className="cursor-pointer font-bold text-slate-700">
                                                        {message.toolCalls.length}{" "}
                                                        herramienta(s) ejecutada(s)
                                                    </summary>
                                                    <div className="mt-2 space-y-2">
                                                        {message.toolCalls.map(
                                                            (tc, idx) => (
                                                                <div
                                                                    key={idx}
                                                                    className="rounded-lg bg-slate-50 p-2"
                                                                >
                                                                    <p className="font-mono font-bold text-slate-800">
                                                                        {tc.name} (
                                                                        {tc.duration_ms}
                                                                        ms)
                                                                    </p>
                                                                    <p className="mt-1 whitespace-pre-wrap text-slate-600">
                                                                        {tc.result}
                                                                    </p>
                                                                </div>
                                                            ),
                                                        )}
                                                    </div>
                                                </details>
                                            )}

                                            {message.farmActionResults?.length >
                                                0 && (
                                                <div className="mt-2 flex flex-wrap gap-1.5">
                                                    {message.farmActionResults.map(
                                                        (fa, i) => (
                                                            <span
                                                                key={i}
                                                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                                    fa.ok
                                                                        ? "bg-emerald-100 text-emerald-900"
                                                                        : "bg-red-100 text-red-900"
                                                                }`}
                                                            >
                                                                {fa.detail}
                                                            </span>
                                                        ),
                                                    )}
                                                </div>
                                            )}

                                            {message.generatedImages?.length >
                                                0 && (
                                                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                                    {message.generatedImages.map(
                                                        (img, i) => (
                                                            <img
                                                                key={i}
                                                                src={img.url}
                                                                alt={img.prompt}
                                                                className="rounded-xl border border-slate-200 object-cover"
                                                            />
                                                        ),
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                            <div ref={chatEndRef} />
                        </div>

                        <form
                            onSubmit={handleSubmit}
                            className="border-t border-slate-100 pt-4"
                        >
                            {attachments.length > 0 && (
                                <div className="mb-2 flex flex-wrap gap-2">
                                    {attachments.map((att, idx) => (
                                        <span
                                            key={idx}
                                            className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1 text-xs font-semibold text-slate-800"
                                        >
                                            {att.name}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setAttachments((prev) =>
                                                        prev.filter(
                                                            (_, i) => i !== idx,
                                                        ),
                                                    )
                                                }
                                                className="text-slate-500 hover:text-red-600"
                                            >
                                                ×
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}

                            <textarea
                                className={`${inputClassName} min-h-24 resize-y`}
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        e.currentTarget.form?.requestSubmit();
                                    }
                                }}
                                placeholder="Escribe una orden avícola o pregunta general para JARVIS…"
                                rows={3}
                            />

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap gap-2">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        multiple
                                        onChange={handleFileSelect}
                                        className="hidden"
                                        accept="image/*,.pdf,.docx,.xlsx,.txt,.csv,.json,.md"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className={secondaryButtonClassName}
                                    >
                                        Adjuntar archivo o imagen
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            isListening
                                                ? stopAllAudio()
                                                : startListening((transcript) =>
                                                      setText((c) =>
                                                          `${c}${c ? " " : ""}${transcript}`,
                                                      ),
                                                  )
                                        }
                                        className={secondaryButtonClassName}
                                    >
                                        {isListening ? "Detener dictado" : "Dictar al campo"}
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    disabled={
                                        (!text.trim() && attachments.length === 0) ||
                                        jarvisState === "thinking"
                                    }
                                    className={primaryButtonClassName}
                                >
                                    {jarvisState === "thinking"
                                        ? "Ejecutando…"
                                        : "Enviar a JARVIS"}
                                </button>
                            </div>

                            {notice && (
                                <p role="status" className="mt-2 text-xs text-slate-600">
                                    {notice}
                                </p>
                            )}
                        </form>
                    </section>
                )}

                {/* TAB 2: ALL 78 TOOLS EXPLORER */}
                {activeTab === "tools" && (
                    <section className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
                        <div className={`${cardClassName} p-5`}>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h3 className="font-bold text-slate-900">
                                    Catálogo completo ({filteredTools.length})
                                </h3>
                                <input
                                    type="search"
                                    value={toolSearch}
                                    onChange={(e) => setToolSearch(e.target.value)}
                                    placeholder="Buscar herramienta..."
                                    className={`${inputClassName} max-w-60`}
                                />
                            </div>

                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {Object.entries(DOMAIN_LABELS).map(([dom, lbl]) => (
                                    <button
                                        key={dom}
                                        type="button"
                                        onClick={() => setDomainFilter(dom)}
                                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                                            domainFilter === dom
                                                ? "bg-olive text-slate-900"
                                                : "bg-slate-100 text-slate-600 hover:bg-cream"
                                        }`}
                                    >
                                        {lbl}
                                    </button>
                                ))}
                            </div>

                            <div className="mt-4 grid max-h-[32rem] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                                {filteredTools.map((tool) => (
                                    <button
                                        key={tool.name}
                                        type="button"
                                        onClick={() => openToolRunner(tool)}
                                        className={`rounded-2xl border p-3 text-left transition ${
                                            selectedTool?.name === tool.name
                                                ? "border-olive bg-cream/60"
                                                : "border-slate-200 bg-white hover:border-olive/50"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-mono text-xs font-bold text-slate-900">
                                                {tool.name}
                                            </span>
                                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                                {DOMAIN_LABELS[tool.domain] || tool.domain}
                                            </span>
                                        </div>
                                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                                            {tool.description}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className={`${cardClassName} p-5`}>
                            <h3 className="font-bold text-slate-900">
                                Ejecución directa
                            </h3>
                            {selectedTool ? (
                                <form onSubmit={handleRunTool} className="mt-3 space-y-3">
                                    <div className="rounded-xl bg-slate-50 p-3">
                                        <p className="font-mono text-sm font-bold text-slate-900">
                                            {selectedTool.name}
                                        </p>
                                        <p className="mt-1 text-xs text-slate-600">
                                            {selectedTool.description}
                                        </p>
                                    </div>

                                    <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
                                        Parámetros JSON
                                        <textarea
                                            value={toolParamsText}
                                            onChange={(e) =>
                                                setToolParamsText(e.target.value)
                                            }
                                            rows={7}
                                            className={`${inputClassName} font-mono text-xs`}
                                        />
                                    </label>

                                    <button
                                        type="submit"
                                        disabled={runningTool}
                                        className={primaryButtonClassName}
                                    >
                                        {runningTool
                                            ? "Ejecutando…"
                                            : `Ejecutar ${selectedTool.name}`}
                                    </button>

                                    {toolOutput && (
                                        <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950 p-3 text-xs text-emerald-300">
                                            {toolOutput}
                                        </pre>
                                    )}
                                </form>
                            ) : (
                                <p className="mt-4 text-sm text-slate-500">
                                    Selecciona cualquiera de las herramientas de la izquierda para inspeccionar sus parámetros y ejecutarla directamente.
                                </p>
                            )}
                        </div>
                    </section>
                )}

                {/* TAB 3: MEMORY, PROTOCOLS & AI DIAGNOSTICS */}
                {activeTab === "brain" && (
                    <section className="grid gap-5 lg:grid-cols-2">
                        {/* Long-term memory */}
                        <div className={`${cardClassName} space-y-4 p-5`}>
                            <h3 className="font-bold text-slate-900">
                                Memoria a Largo Plazo de JARVIS
                            </h3>
                            <form onSubmit={handleSaveMemory} className="grid gap-2 sm:grid-cols-3">
                                <input
                                    className={inputClassName}
                                    placeholder="Categoría (notes)"
                                    value={memForm.category}
                                    onChange={(e) =>
                                        setMemForm((p) => ({ ...p, category: e.target.value }))
                                    }
                                />
                                <input
                                    className={inputClassName}
                                    placeholder="Clave"
                                    value={memForm.key}
                                    onChange={(e) =>
                                        setMemForm((p) => ({ ...p, key: e.target.value }))
                                    }
                                />
                                <input
                                    className={inputClassName}
                                    placeholder="Valor a recordar"
                                    value={memForm.value}
                                    onChange={(e) =>
                                        setMemForm((p) => ({ ...p, value: e.target.value }))
                                    }
                                    required
                                />
                                <button
                                    type="submit"
                                    className={`${primaryButtonClassName} sm:col-span-3`}
                                >
                                    Guardar en memoria
                                </button>
                            </form>

                            <div className="max-h-64 space-y-2 overflow-y-auto">
                                {Object.entries(memoryData).map(([cat, entries]) =>
                                    entries && typeof entries === "object"
                                        ? Object.entries(entries).map(([k, valObj]) => (
                                              <div
                                                  key={`${cat}-${k}`}
                                                  className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs"
                                              >
                                                  <div>
                                                      <span className="font-bold text-slate-800">
                                                          [{cat}] {k}:
                                                      </span>{" "}
                                                      <span className="text-slate-600">
                                                          {typeof valObj === "object"
                                                              ? valObj.value
                                                              : String(valObj)}
                                                      </span>
                                                  </div>
                                                  <button
                                                      type="button"
                                                      onClick={() =>
                                                          handleDeleteMemory(cat, k)
                                                      }
                                                      className="text-red-600 hover:underline"
                                                  >
                                                      Borrar
                                                  </button>
                                              </div>
                                          ))
                                        : null,
                                )}
                            </div>
                        </div>

                        {/* Protocols */}
                        <div className={`${cardClassName} space-y-4 p-5`}>
                            <h3 className="font-bold text-slate-900">
                                Protocolos de Automatización
                            </h3>
                            <form onSubmit={handleSaveProtocol} className="space-y-2">
                                <input
                                    className={inputClassName}
                                    placeholder="Nombre del protocolo (ej. revision_matutina)"
                                    value={protoForm.name}
                                    onChange={(e) =>
                                        setProtoForm((p) => ({ ...p, name: e.target.value }))
                                    }
                                    required
                                />
                                <textarea
                                    className={inputClassName}
                                    rows={2}
                                    placeholder="Instrucciones que ejecutará JARVIS al activarlo..."
                                    value={protoForm.instructions}
                                    onChange={(e) =>
                                        setProtoForm((p) => ({
                                            ...p,
                                            instructions: e.target.value,
                                        }))
                                    }
                                    required
                                />
                                <button type="submit" className={primaryButtonClassName}>
                                    Guardar protocolo
                                </button>
                            </form>

                            <div className="max-h-64 space-y-2 overflow-y-auto">
                                {Object.entries(protocols).map(([name, instr]) => (
                                    <div
                                        key={name}
                                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-slate-900">
                                                {name}
                                            </span>
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveTab("chat");
                                                        sendMessage(
                                                            `Activa el protocolo ${name}`,
                                                        );
                                                    }}
                                                    className="font-bold text-[#566545] hover:underline"
                                                >
                                                    Ejecutar
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleDeleteProtocol(name)
                                                    }
                                                    className="text-red-600 hover:underline"
                                                >
                                                    Eliminar
                                                </button>
                                            </div>
                                        </div>
                                        <p className="mt-1 text-slate-600">{instr}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Farm AI Recommendations saved in CockroachDB */}
                        <div className={`${cardClassName} space-y-4 p-5 lg:col-span-2`}>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 className="font-bold text-slate-900">
                                        Diagnósticos y Recomendaciones IA de la Finca
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Guardados automáticamente en CockroachDB cuando JARVIS analiza tus lotes.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveTab("chat");
                                        sendMessage(
                                            "Analiza cada lote activo de mi finca y guarda una recomendación IA en la base de datos para el lote más prioritario.",
                                        );
                                    }}
                                    className={primaryButtonClassName}
                                >
                                    Generar diagnóstico IA ahora
                                </button>
                            </div>

                            {recommendations.length === 0 ? (
                                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                                    Aún no hay recomendaciones IA guardadas. Pídele al pollo JARVIS que analice un lote y guarde su diagnóstico.
                                </p>
                            ) : (
                                <div className="grid gap-3 md:grid-cols-2">
                                    {recommendations.map((rec) => (
                                        <article
                                            key={rec.recomendacion_id}
                                            className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-bold text-slate-900">
                                                    Lote #{rec.lote_id}
                                                </span>
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                                        rec.nivel_alerta === "CRITICA"
                                                            ? "bg-red-100 text-red-900"
                                                            : rec.nivel_alerta ===
                                                                "PREVENTIVA"
                                                              ? "bg-amber-100 text-amber-900"
                                                              : "bg-emerald-100 text-emerald-900"
                                                    }`}
                                                >
                                                    {rec.nivel_alerta}
                                                </span>
                                            </div>
                                            <p className="mt-2 text-xs text-slate-700">
                                                {rec.diagnostico_ia}
                                            </p>
                                            <p className="mt-2 whitespace-pre-wrap rounded-xl bg-white p-2.5 text-xs text-slate-600">
                                                {rec.acciones_sugeridas}
                                            </p>
                                            <div className="mt-3 flex items-center justify-between">
                                                <span className="text-[11px] text-slate-500">
                                                    {rec.aplicada_por_finca
                                                        ? "Aplicada por finca"
                                                        : "Pendiente de aplicar"}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleToggleRecommendation(rec)
                                                    }
                                                    className={secondaryButtonClassName}
                                                >
                                                    {rec.aplicada_por_finca
                                                        ? "Marcar pendiente"
                                                        : "Marcar aplicada"}
                                                </button>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </div>
                    </section>
                )}

                {/* TAB 4: INTERACTIVE 3D WORLD */}
                {activeTab === "world" && (
                    <AvicolaWorldExplorer
                        fincaNombre={farmContext?.finca?.nombre || "Gestión Avícola"}
                        activeLots={
                            farmContext?.lotes?.filter((l) => l.estado === "ACTIVO") || []
                        }
                    />
                )}

                {/* TAB 5: ARCHITECTURAL PHOTOGRAPHY GALLERY */}
                {activeTab === "gallery" && <UnseenShowcaseGallery />}
            </PageLayout>
        </>
    );
}
