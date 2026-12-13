import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useJarvis } from "../context/JarvisContext.jsx";
import JarvisChickenAvatar, { JARVIS_THEMES } from "./JarvisChickenAvatar.jsx";
import JarvisHologramModal from "./JarvisHologramModal.jsx";
import ExpandableMessageText from "./ExpandableMessageText.jsx";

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

const QUICK_PROMPTS_AVICOLA = [
    { label: "JARVIS, preséntate", tag: "Feria" },
    { label: "Analiza mis lotes activos y desviaciones", tag: "Diagnóstico" },
    { label: "Revisa los indicadores recientes", tag: "Reportes" },
    { label: "Cambia tu color a salvia", tag: "Estilo" },
];

const QUICK_PROMPTS_NORMAL = [
    { label: "¿Qué noticias importantes hay hoy en el mundo?", tag: "Internet" },
    { label: "Explícame qué es la energía solar espacial", tag: "Ciencia" },
    { label: "¿Cómo está el clima hoy en Quito?", tag: "Clima" },
    { label: "Cambia tu color a botánico", tag: "Estilo" },
];

export default function AssistantChatWidget() {
    const navigate = useNavigate();
    const shouldReduceMotion = useReducedMotion();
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
        liveMode,
        toggleLiveMode,
        widgetOpen,
        setWidgetOpen,
        jarvisState,
        audioLevel,
        messages,
        notice,
        bridgeStatus,
        sendMessage,
        startListening,
        stopAllAudio,
    } = useJarvis();

    const [draft, setDraft] = useState("");
    const [attachments, setAttachments] = useState([]);
    const [showConfig, setShowConfig] = useState(false);
    const inputRef = useRef(null);
    const fileInputRef = useRef(null);
    const conversationRef = useRef(null);

    const palette = JARVIS_THEMES[theme] ?? JARVIS_THEMES.olive;

    useEffect(() => {
        if (widgetOpen) {
            inputRef.current?.focus();
        }
    }, [widgetOpen]);

    useEffect(() => {
        if (widgetOpen && conversationRef.current) {
            conversationRef.current.scrollTo({
                top: conversationRef.current.scrollHeight,
                behavior: shouldReduceMotion ? "auto" : "smooth",
            });
        }
    }, [messages, jarvisState, widgetOpen, shouldReduceMotion]);

    async function handleFileSelect(event) {
        const files = Array.from(event.target.files || []);
        if (files.length === 0) return;

        const next = [];
        for (const file of files.slice(0, 3)) {
            const dataB64 = await fileToBase64(file);
            next.push({
                name: file.name,
                mime: file.type || "application/octet-stream",
                data_b64: dataB64,
            });
        }
        setAttachments((prev) => [...prev, ...next].slice(0, 4));
        event.target.value = "";
    }

    async function handleSubmit(event) {
        event.preventDefault();
        const text = draft.trim();
        if (!text && attachments.length === 0) return;
        const currentFiles = attachments;
        setDraft("");
        setAttachments([]);
        await sendMessage(text, currentFiles);
    }

    const isListening = jarvisState === "listening";
    const isThinking = jarvisState === "thinking";
    const isSpeaking = jarvisState === "speaking";
    const isBusy = isThinking || isSpeaking;

    const statusCopy = isListening
        ? "Escuchando su voz…"
        : isThinking
          ? "Analizando consulta…"
          : isSpeaking
            ? "Hablando…"
            : bridgeStatus.online
              ? normalMode
                ? "En línea · Modo normal (internet)"
                : "En línea · Finca y consultas"
              : "Puente desconectado";

    return (
        <>
            <JarvisHologramModal />
            <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end sm:bottom-6 sm:right-6">
                <AnimatePresence initial={false}>
                    {widgetOpen && (
                        <motion.section
                            id="assistant-chat-panel"
                            role="dialog"
                            aria-modal="false"
                            aria-labelledby="assistant-chat-title"
                            onKeyDown={(e) => {
                                if (e.key === "Escape") setWidgetOpen(false);
                            }}
                            initial={{ opacity: 0, y: 18, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 12, scale: 0.95 }}
                            transition={{
                                duration: shouldReduceMotion ? 0 : 0.28,
                                ease: [0.22, 1, 0.36, 1],
                            }}
                            style={{ transformOrigin: "bottom right" }}
                            className="mb-3 flex h-[36rem] max-h-[calc(100dvh-6.5rem)] w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-[1.85rem] border border-ink/14 bg-plaster/95 text-ink shadow-[0_28px_72px_-20px_rgba(22,22,21,0.34)] backdrop-blur-xl sm:w-[26.5rem]"
                        >
                            {/* Clean Light-Glass Architectural Header (JARVIS Protagonist, Zero Clutter) */}
                            <header className="border-b border-ink/10 bg-white/85 px-4 py-3 backdrop-blur-md">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <JarvisChickenAvatar
                                            state={jarvisState}
                                            audioLevel={audioLevel}
                                            theme={theme}
                                            size="sm"
                                            surface="light"
                                            interactive={false}
                                        />
                                        <div className="min-w-0">
                                            <div className="flex items-baseline gap-1.5">
                                                <h2
                                                    id="assistant-chat-title"
                                                    className="truncate text-base font-bold tracking-tight text-ink"
                                                >
                                                    JARVIS
                                                </h2>
                                                <span className="font-editorial text-lg text-ink/85">
                                                    {normalMode ? "normal" : "avícola"}
                                                </span>
                                            </div>
                                            <p className="flex items-center gap-1.5 truncate text-[11px] font-medium text-ink/65">
                                                <span
                                                    style={{
                                                        backgroundColor: bridgeStatus.online
                                                            ? palette.primary
                                                            : "#d97706",
                                                    }}
                                                    className={`size-1.5 shrink-0 rounded-full ${
                                                        isListening || isBusy || liveMode
                                                            ? "animate-pulse"
                                                            : ""
                                                    }`}
                                                />
                                                <span className="truncate">{statusCopy}</span>
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setShowConfig((s) => !s)}
                                            aria-expanded={showConfig}
                                            title="Ajustes de voz y color"
                                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                                                showConfig
                                                    ? "border-ink bg-ink text-plaster"
                                                    : "border-ink/15 bg-white text-ink/80 hover:border-ink hover:text-ink"
                                            }`}
                                        >
                                            Ajustes
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setWidgetOpen(false);
                                                navigate("/asistente");
                                            }}
                                            title="Abrir Estudio JARVIS"
                                            className="rounded-full border border-ink/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink/80 transition hover:border-ink hover:text-ink"
                                        >
                                            Expandir ↗
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setWidgetOpen(false)}
                                            aria-label="Cerrar chat JARVIS"
                                            className="grid size-7 place-items-center rounded-full text-ink/60 transition hover:bg-ink/8 hover:text-ink"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                </div>

                                {/* Quick Live Voice Bar */}
                                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-ink/8 pt-2">
                                    <span className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-ink/45">
                                        Texto o comando de voz
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setTtsEnabled(!ttsEnabled)}
                                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                                ttsEnabled
                                                    ? "border-ink/20 bg-cream text-ink"
                                                    : "border-ink/10 bg-white text-ink/45"
                                            }`}
                                        >
                                            {ttsEnabled ? "Voz ON" : "Voz OFF"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={toggleLiveMode}
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                                liveMode
                                                    ? "bg-red-600 text-white animate-pulse"
                                                    : "bg-ink text-plaster hover:bg-olive hover:text-ink"
                                            }`}
                                        >
                                            {liveMode ? "Modo Vivo ON" : "Modo Vivo"}
                                        </button>
                                        {(isBusy || liveMode || isListening) && (
                                            <button
                                                type="button"
                                                onClick={stopAllAudio}
                                                className="rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                                            >
                                                Stop
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Collapsible Voice & Aura Drawer (Keeps chat roomy!) */}
                                <AnimatePresence initial={false}>
                                    {showConfig && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: "auto" }}
                                            exit={{ opacity: 0, height: 0 }}
                                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                            className="overflow-hidden"
                                        >
                                            <div className="mt-2.5 space-y-2.5 rounded-2xl border border-ink/10 bg-plaster/75 p-3">
                                                <div className="flex items-center justify-between gap-2 rounded-xl border border-ink/10 bg-white/80 px-2.5 py-2">
                                                    <div className="min-w-0">
                                                        <p className="text-[11px] font-bold text-ink">
                                                            Modo JARVIS normal
                                                        </p>
                                                        <p className="truncate text-[10px] text-ink/60">
                                                            Consultas generales y búsqueda web
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        aria-pressed={normalMode}
                                                        onClick={toggleNormalMode}
                                                        className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                                                            normalMode
                                                                ? "bg-olive text-white shadow-xs"
                                                                : "border border-ink/20 bg-plaster text-ink hover:border-ink"
                                                        }`}
                                                    >
                                                        {normalMode ? "Activado" : "Modo JARVIS normal"}
                                                    </button>
                                                </div>

                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-ink/60">
                                                        Aura
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        {Object.entries(JARVIS_THEMES).map(([key, pal]) => (
                                                            <button
                                                                key={key}
                                                                type="button"
                                                                title={pal.label}
                                                                aria-label={`Tema ${pal.label}`}
                                                                onClick={() => setTheme(key)}
                                                                style={{ backgroundColor: pal.primary }}
                                                                className={`size-4 rounded-full transition ${
                                                                    theme === key
                                                                        ? "ring-2 ring-ink ring-offset-2 ring-offset-plaster scale-110"
                                                                        : "opacity-70 hover:opacity-100"
                                                                }`}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>

                                                <label className="grid gap-1 text-[11px] font-semibold text-ink/70">
                                                    Voz de JARVIS
                                                    <select
                                                        id="widget-voice-select"
                                                        value={voice}
                                                        onChange={(e) => setVoice(e.target.value)}
                                                        className="w-full min-w-0 truncate rounded-xl border border-ink/15 bg-white px-2.5 py-1.5 text-xs font-medium text-ink outline-none focus:border-ink"
                                                    >
                                                        {voicesList.map((v) => (
                                                            <option key={v.id} value={v.id}>
                                                                {v.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>

                                                {voice === "fish_audio" && (
                                                    <label className="grid gap-1 text-[11px] font-semibold text-ink/70">
                                                        Modelo Clon
                                                        <select
                                                            id="widget-fish-model-select"
                                                            value={fishModelId}
                                                            onChange={(e) => setFishModelId(e.target.value)}
                                                            className="w-full min-w-0 truncate rounded-xl border border-ink/15 bg-white px-2.5 py-1.5 text-xs font-medium text-ink outline-none focus:border-ink"
                                                        >
                                                            {fishModelsList.map((m) => (
                                                                <option key={m.id} value={m.id}>
                                                                    {m.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </label>
                                                )}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </header>

                            {/* Generous Animated Conversation Stream */}
                            <div
                                ref={conversationRef}
                                aria-live="polite"
                                data-lenis-prevent
                                className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4"
                            >
                                {messages.map((message) => {
                                    const isUser = message.role === "user";
                                    return (
                                        <motion.div
                                            key={message.id}
                                            initial={
                                                shouldReduceMotion
                                                    ? false
                                                    : { opacity: 0, y: 10, scale: 0.98 }
                                            }
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            transition={{
                                                duration: 0.28,
                                                ease: [0.22, 1, 0.36, 1],
                                            }}
                                            className={`flex flex-col ${
                                                isUser ? "items-end" : "items-start"
                                            }`}
                                        >
                                            <div
                                                className={`max-w-[90%] wrap-break-word rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                                                    isUser
                                                        ? "rounded-br-xs bg-ink text-plaster font-medium"
                                                        : "rounded-bl-xs border border-ink/10 bg-white/95 text-ink"
                                                }`}
                                            >
                                                {!isUser && (
                                                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ink/45">
                                                        JARVIS
                                                    </p>
                                                )}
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

                                                {message.attachments?.length > 0 && (
                                                    <div className="mt-2 flex flex-wrap gap-1">
                                                        {message.attachments.map((att, idx) => (
                                                            <span
                                                                key={idx}
                                                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                                                    isUser
                                                                        ? "bg-white/15 text-plaster"
                                                                        : "bg-cream text-ink"
                                                                }`}
                                                            >
                                                                {att.name}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}

                                                {message.toolCalls?.length > 0 && (
                                                    <details className="mt-2 rounded-xl border border-ink/8 bg-plaster/60 p-2 text-[11px] text-ink/75">
                                                        <summary className="cursor-pointer font-semibold text-ink">
                                                            {message.toolCalls.length} acción(es) ejecutada(s)
                                                        </summary>
                                                        <ul className="mt-1.5 space-y-1">
                                                            {message.toolCalls.map((tc, i) => (
                                                                <li key={i} className="border-t border-ink/8 pt-1">
                                                                    <span className="font-mono font-bold text-ink">
                                                                        {tc.name}
                                                                    </span>{" "}
                                                                    <span className="text-ink/45">
                                                                        ({tc.duration_ms}ms)
                                                                    </span>
                                                                    <p className="mt-0.5 line-clamp-3 text-ink/70">
                                                                        {tc.result}
                                                                    </p>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </details>
                                                )}

                                                {message.farmActionResults?.length > 0 && (
                                                    <div className="mt-2 flex flex-wrap gap-1">
                                                        {message.farmActionResults.map((fa, i) => (
                                                            <span
                                                                key={i}
                                                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                                    fa.ok
                                                                        ? "bg-emerald-100 text-emerald-900"
                                                                        : "bg-red-100 text-red-900"
                                                                }`}
                                                            >
                                                                {fa.detail}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}

                                                {message.generatedImages?.length > 0 && (
                                                    <div className="mt-2 space-y-2">
                                                        {message.generatedImages.map((img, i) => (
                                                            <img
                                                                key={i}
                                                                src={img.url}
                                                                alt={img.prompt || "Imagen JARVIS"}
                                                                className="max-h-48 w-full rounded-xl border border-ink/10 object-cover"
                                                            />
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </motion.div>
                                    );
                                })}

                                {/* Animated Live Thinking Bubble */}
                                {isThinking && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="flex items-start"
                                    >
                                        <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-xs border border-ink/10 bg-white/95 px-4 py-2.5 text-xs font-medium text-ink/70 shadow-xs">
                                            <span className="flex gap-1">
                                                <span className="size-1.5 rounded-full bg-olive animate-bounce [animation-delay:0ms]" />
                                                <span className="size-1.5 rounded-full bg-olive animate-bounce [animation-delay:150ms]" />
                                                <span className="size-1.5 rounded-full bg-olive animate-bounce [animation-delay:300ms]" />
                                            </span>
                                            <span>Analizando…</span>
                                        </div>
                                    </motion.div>
                                )}

                                {/* Organized Quick Text / Voice Commands */}
                                {messages.length <= 1 && !isThinking && (
                                    <motion.div
                                        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.08, duration: 0.3 }}
                                        className="space-y-2 pt-2"
                                    >
                                        <p className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ink/45">
                                            Sugerencias rápidas
                                        </p>
                                        <div className="grid gap-1.5">
                                            {(normalMode
                                                ? QUICK_PROMPTS_NORMAL
                                                : QUICK_PROMPTS_AVICOLA
                                            ).map((item) => (
                                                <button
                                                    key={item.label}
                                                    type="button"
                                                    onClick={() => sendMessage(item.label)}
                                                    className="group flex items-center justify-between gap-2 rounded-xl border border-ink/10 bg-white/85 px-3.5 py-2 text-left text-xs font-medium text-ink transition hover:border-ink hover:bg-white"
                                                >
                                                    <span className="truncate">{item.label}</span>
                                                    <span className="flex shrink-0 items-center gap-1.5">
                                                        <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-semibold text-ink/65">
                                                            {item.tag}
                                                        </span>
                                                        <span
                                                            aria-hidden="true"
                                                            className="text-ink/45 transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                                                        >
                                                            ↘
                                                        </span>
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </motion.div>
                                )}
                            </div>

                            {/* Clean Editorial Input Form */}
                            <form
                                onSubmit={handleSubmit}
                                className="border-t border-ink/10 bg-white/90 p-3 backdrop-blur-md"
                            >
                                {attachments.length > 0 && (
                                    <div className="mb-2 flex flex-wrap gap-1.5">
                                        {attachments.map((att, idx) => (
                                            <span
                                                key={idx}
                                                className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-ink"
                                            >
                                                {att.name}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setAttachments((prev) =>
                                                            prev.filter((_, i) => i !== idx),
                                                        )
                                                    }
                                                    className="text-ink/50 hover:text-red-600"
                                                >
                                                    ×
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                )}

                                <div className="flex items-end gap-1.5">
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
                                        title="Adjuntar archivo o imagen"
                                        aria-label="Adjuntar archivo"
                                        className="grid size-10 shrink-0 place-items-center rounded-full border border-ink/15 bg-white text-ink/70 transition hover:border-ink hover:text-ink"
                                    >
                                        <svg viewBox="0 0 24 24" fill="none" className="size-4">
                                            <path
                                                d="M21 11.5 12.5 20a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-2.8-2.8L15.5 7.5"
                                                stroke="currentColor"
                                                strokeWidth="1.7"
                                                strokeLinecap="round"
                                            />
                                        </svg>
                                    </button>
                                    <textarea
                                        id="assistant-chat-input"
                                        ref={inputRef}
                                        value={draft}
                                        onChange={(e) => setDraft(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter" && !e.shiftKey) {
                                                e.preventDefault();
                                                e.currentTarget.form?.requestSubmit();
                                            }
                                        }}
                                        rows={1}
                                        maxLength={2000}
                                        placeholder="Escribe o dicta a JARVIS…"
                                        className="max-h-24 min-h-10 min-w-0 flex-1 resize-y rounded-2xl border border-ink/15 bg-white px-3.5 py-2 text-sm text-ink outline-none transition placeholder:text-ink/40 focus:border-ink focus:ring-2 focus:ring-ink/10"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            isListening ? stopAllAudio() : startListening()
                                        }
                                        aria-label={
                                            isListening ? "Detener micrófono" : "Hablar con JARVIS"
                                        }
                                        className={`grid size-10 shrink-0 place-items-center rounded-full border transition ${
                                            isListening
                                                ? "border-red-400 bg-red-50 text-red-600 animate-pulse"
                                                : "border-ink/15 bg-white text-ink/75 hover:border-ink hover:text-ink"
                                        }`}
                                    >
                                        <svg viewBox="0 0 24 24" fill="none" className="size-4">
                                            <rect
                                                x="9"
                                                y="3"
                                                width="6"
                                                height="12"
                                                rx="3"
                                                stroke="currentColor"
                                                strokeWidth="1.7"
                                            />
                                            <path
                                                d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-3 0h6"
                                                stroke="currentColor"
                                                strokeLinecap="round"
                                                strokeWidth="1.7"
                                            />
                                        </svg>
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={
                                            (!draft.trim() && attachments.length === 0) ||
                                            isThinking
                                        }
                                        aria-label="Enviar orden a JARVIS"
                                        className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-plaster transition hover:bg-olive hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
                                    >
                                        <svg viewBox="0 0 24 24" fill="none" className="size-4">
                                            <path
                                                d="m4 12 16-8-5.5 16-2.8-6.2L4 12Z"
                                                stroke="currentColor"
                                                strokeLinejoin="round"
                                                strokeWidth="1.8"
                                            />
                                        </svg>
                                    </button>
                                </div>

                                {notice && (
                                    <p role="status" className="mt-1.5 px-1 text-[11px] text-ink/55">
                                        {notice}
                                    </p>
                                )}
                            </form>
                        </motion.section>
                    )}
                </AnimatePresence>

                {/* Floating Chick Launcher */}
                <div className="flex items-center gap-2.5">
                    {!widgetOpen && (jarvisState !== "idle" || liveMode) && (
                        <motion.span
                            initial={{ opacity: 0, x: 8 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="rounded-full border border-ink/15 bg-white/90 px-3.5 py-1 text-xs font-semibold text-ink shadow-md backdrop-blur-md"
                        >
                            {isSpeaking
                                ? "JARVIS hablando…"
                                : isListening
                                  ? "Escuchando…"
                                  : isThinking
                                    ? "Procesando…"
                                    : "Modo Vivo"}
                        </motion.span>
                    )}
                    <JarvisChickenAvatar
                        state={jarvisState}
                        audioLevel={audioLevel}
                        theme={theme}
                        size="md"
                        surface="light"
                        onClick={() => setWidgetOpen((prev) => !prev)}
                        aria-label={widgetOpen ? "Cerrar Pollo JARVIS" : "Abrir Pollo JARVIS"}
                    />
                </div>
            </div>
        </>
    );
}
