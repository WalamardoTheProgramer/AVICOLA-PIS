import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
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

export default function AssistantChatWidget() {
    const navigate = useNavigate();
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
    const inputRef = useRef(null);
    const fileInputRef = useRef(null);
    const conversationRef = useRef(null);

    const palette = JARVIS_THEMES[theme] ?? JARVIS_THEMES.gold;

    useEffect(() => {
        if (widgetOpen) {
            inputRef.current?.focus();
        }
    }, [widgetOpen]);

    useEffect(() => {
        if (widgetOpen && conversationRef.current) {
            conversationRef.current.scrollTop =
                conversationRef.current.scrollHeight;
        }
    }, [messages, widgetOpen]);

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
    const isBusy = jarvisState === "thinking" || jarvisState === "speaking";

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
                            initial={{ opacity: 0, y: 16, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.96 }}
                            transition={{
                                duration: 0.22,
                                ease: [0.22, 1, 0.36, 1],
                            }}
                            style={{
                                transformOrigin: "bottom right",
                            }}
                            className="mb-3 flex h-[34rem] max-h-[calc(100dvh-7rem)] w-[calc(100vw-2rem)] max-w-md flex-col overflow-hidden rounded-[1.75rem] border border-ink/15 bg-plaster/95 shadow-[0_28px_70px_-20px_rgba(22,22,21,0.35)] backdrop-blur-xl sm:w-[26rem]"
                        >
                            {/* JARVIS HUD Header */}
                            <header className="bg-obsidian px-4 py-3.5 text-white">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <JarvisChickenAvatar
                                            state={jarvisState}
                                            audioLevel={audioLevel}
                                            theme={theme}
                                            size="xs"
                                            surface="dark"
                                            interactive={false}
                                        />
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <h2
                                                    id="assistant-chat-title"
                                                    style={{ color: palette.primary }}
                                                    className="truncate text-sm font-bold tracking-wide"
                                                >
                                                    JARVIS Avícola
                                                </h2>
                                                <span
                                                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                        bridgeStatus.online
                                                            ? "bg-emerald-500/20 text-emerald-300"
                                                            : "bg-amber-500/20 text-amber-300"
                                                    }`}
                                                >
                                                    {bridgeStatus.online
                                                        ? `${bridgeStatus.toolsCount} tools`
                                                        : "Desconectado"}
                                                </span>
                                            </div>
                                            <p className="truncate text-[11px] text-white/70">
                                                {jarvisState === "listening"
                                                    ? "Escuchando su voz…"
                                                    : jarvisState === "thinking"
                                                      ? "Ejecutando y analizando…"
                                                      : jarvisState === "speaking"
                                                        ? "Hablando…"
                                                        : "Finca Avícola · Consultas IA"}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setWidgetOpen(false);
                                                navigate("/asistente");
                                            }}
                                            title="Abrir Centro de Control JARVIS"
                                            className="rounded-lg border border-white/15 px-2 py-1 text-[11px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                                        >
                                            Expandir
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setWidgetOpen(false)}
                                            aria-label="Cerrar asistente JARVIS"
                                            className="grid size-8 place-items-center rounded-lg text-white/75 transition hover:bg-white/10 hover:text-white"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                </div>

                                {/* Controls & Theme bar */}
                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                                    <div className="flex items-center gap-1.5">
                                        {Object.entries(JARVIS_THEMES).map(([key, pal]) => (
                                            <button
                                                key={key}
                                                type="button"
                                                title={pal.label}
                                                aria-label={`Tema ${pal.label}`}
                                                onClick={() => setTheme(key)}
                                                style={{ backgroundColor: pal.primary }}
                                                className={`size-3.5 rounded-full transition ${
                                                    theme === key
                                                        ? "ring-2 ring-white ring-offset-1 ring-offset-slate-950 scale-110"
                                                        : "opacity-65 hover:opacity-100"
                                                }`}
                                            />
                                        ))}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setTtsEnabled(!ttsEnabled)}
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                                ttsEnabled
                                                    ? "bg-white/15 text-white"
                                                    : "bg-white/5 text-white/50"
                                            }`}
                                        >
                                            {ttsEnabled ? "Voz ON" : "Voz OFF"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={toggleLiveMode}
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                                                liveMode
                                                    ? "bg-red-500 text-white animate-pulse"
                                                    : "bg-white/10 text-white/80 hover:bg-white/20"
                                            }`}
                                        >
                                            {liveMode ? "Modo Vivo ON" : "Modo Vivo"}
                                        </button>
                                        {(isBusy || liveMode || isListening) && (
                                            <button
                                                type="button"
                                                onClick={stopAllAudio}
                                                className="rounded-full bg-red-500/20 px-2 py-0.5 text-[11px] font-semibold text-red-200 hover:bg-red-500/40"
                                            >
                                                Stop
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Voice Selector Row */}
                                <div className="mt-2 grid gap-1.5">
                                    <div className="flex items-center gap-2">
                                        <label
                                            htmlFor="widget-voice-select"
                                            className="shrink-0 text-[11px] font-semibold text-white/65"
                                        >
                                            Voz:
                                        </label>
                                        <select
                                            id="widget-voice-select"
                                            value={voice}
                                            onChange={(e) => setVoice(e.target.value)}
                                            className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-medium text-white outline-none focus:border-white/40"
                                        >
                                            {voicesList.map((v) => (
                                                <option key={v.id} value={v.id}>
                                                    {v.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    {voice === "fish_audio" && (
                                        <div className="flex items-center gap-2">
                                            <label
                                                htmlFor="widget-fish-model-select"
                                                className="shrink-0 text-[11px] font-semibold text-white/65"
                                            >
                                                Clon:
                                            </label>
                                            <select
                                                id="widget-fish-model-select"
                                                value={fishModelId}
                                                onChange={(e) => setFishModelId(e.target.value)}
                                                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-medium text-white outline-none focus:border-white/40"
                                            >
                                                {fishModelsList.map((m) => (
                                                    <option key={m.id} value={m.id}>
                                                        {m.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>
                            </header>

                            {/* Conversation Stream */}
                            <div
                                ref={conversationRef}
                                aria-live="polite"
                                data-lenis-prevent
                                className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-cream/25 p-3.5"
                            >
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
                                                className={`max-w-[88%] wrap-break-word rounded-2xl px-3.5 py-2.5 text-sm leading-5 shadow-xs ${
                                                    isUser
                                                        ? "rounded-br-sm bg-olive text-slate-900 font-medium"
                                                        : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                                                }`}
                                            >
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
                                                    <div className="mt-1.5 flex flex-wrap gap-1">
                                                        {message.attachments.map((att, idx) => (
                                                            <span
                                                                key={idx}
                                                                className="rounded-md bg-black/10 px-2 py-0.5 text-[11px]"
                                                            >
                                                                {att.name}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}

                                                {message.toolCalls?.length > 0 && (
                                                    <details className="mt-2 rounded-xl bg-slate-50 p-2 text-[11px] text-slate-600">
                                                        <summary className="cursor-pointer font-semibold text-slate-700">
                                                            {message.toolCalls.length} herramienta(s) ejecutada(s)
                                                        </summary>
                                                        <ul className="mt-1.5 space-y-1">
                                                            {message.toolCalls.map((tc, i) => (
                                                                <li key={i} className="border-t border-slate-200 pt-1">
                                                                    <span className="font-mono font-bold text-slate-800">
                                                                        {tc.name}
                                                                    </span>{" "}
                                                                    <span className="text-slate-400">
                                                                        ({tc.duration_ms}ms)
                                                                    </span>
                                                                    <p className="mt-0.5 line-clamp-3 text-slate-600">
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
                                                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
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
                                                                className="max-h-48 w-full rounded-xl border border-slate-200 object-cover"
                                                            />
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}

                                {messages.length <= 1 && (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        {[
                                            "JARVIS, preséntate",
                                            "Analiza mis lotes activos y desviaciones",
                                            "Revisa los indicadores recientes",
                                            "Cambia tu color a cian",
                                        ].map((suggestion) => (
                                            <button
                                                key={suggestion}
                                                type="button"
                                                onClick={() => sendMessage(suggestion)}
                                                className="rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-olive hover:bg-cream"
                                            >
                                                {suggestion}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Input Form */}
                            <form
                                onSubmit={handleSubmit}
                                className="border-t border-slate-200 bg-white p-3"
                            >
                                {attachments.length > 0 && (
                                    <div className="mb-2 flex flex-wrap gap-1.5">
                                        {attachments.map((att, idx) => (
                                            <span
                                                key={idx}
                                                className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-slate-800"
                                            >
                                                {att.name}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setAttachments((prev) =>
                                                            prev.filter((_, i) => i !== idx),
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
                                        className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50"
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
                                        placeholder="Ordene a JARVIS lo que necesite…"
                                        className="max-h-24 min-h-10 min-w-0 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-olive focus:ring-2 focus:ring-olive/20"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            isListening ? stopAllAudio() : startListening()
                                        }
                                        aria-label={
                                            isListening ? "Detener micrófono" : "Hablar con JARVIS"
                                        }
                                        className={`grid size-10 shrink-0 place-items-center rounded-xl border transition ${
                                            isListening
                                                ? "border-red-300 bg-red-50 text-red-600 animate-pulse"
                                                : "border-slate-200 text-slate-600 hover:bg-slate-50"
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
                                            jarvisState === "thinking"
                                        }
                                        aria-label="Enviar orden a JARVIS"
                                        style={{ backgroundColor: palette.primary }}
                                        className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-950 font-bold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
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
                                    <p role="status" className="mt-1.5 px-1 text-[11px] text-slate-500">
                                        {notice}
                                    </p>
                                )}
                            </form>
                        </motion.section>
                    )}
                </AnimatePresence>

                {/* Animated Chicken Floating Launcher */}
                <div className="flex items-center gap-2">
                    {!widgetOpen && (jarvisState !== "idle" || liveMode) && (
                        <motion.span
                            initial={{ opacity: 0, x: 8 }}
                            animate={{ opacity: 1, x: 0 }}
                            style={{
                                borderColor: palette.primary,
                                backgroundColor: palette.bg,
                                color: palette.badgeText,
                            }}
                            className="rounded-full border px-3 py-1 text-xs font-bold shadow-lg"
                        >
                            {jarvisState === "speaking"
                                ? "JARVIS hablando…"
                                : jarvisState === "listening"
                                  ? "Escuchando…"
                                  : jarvisState === "thinking"
                                    ? "Procesando…"
                                    : "Modo Vivo"}
                        </motion.span>
                    )}
                    <JarvisChickenAvatar
                        state={jarvisState}
                        audioLevel={audioLevel}
                        theme={theme}
                        size="sm"
                        surface="light"
                        onClick={() => setWidgetOpen((prev) => !prev)}
                        aria-label={widgetOpen ? "Cerrar Pollo JARVIS" : "Abrir Pollo JARVIS"}
                    />
                </div>
            </div>
        </>
    );
}
