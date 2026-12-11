import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export default function AssistantChatWidget() {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState("");
    const [messages, setMessages] = useState([]);
    const [notice, setNotice] = useState("");
    const [listening, setListening] = useState(false);
    const shouldReduceMotion = useReducedMotion();
    const inputRef = useRef(null);
    const conversationRef = useRef(null);
    const toggleRef = useRef(null);
    const recognitionRef = useRef(null);

    useEffect(() => {
        if (open) inputRef.current?.focus();
    }, [open]);

    useEffect(
        () => () => {
            recognitionRef.current?.stop();
        },
        [],
    );

    useEffect(() => {
        if (open && conversationRef.current) {
            conversationRef.current.scrollTop =
                conversationRef.current.scrollHeight;
        }
    }, [messages, open]);

    const closePanel = useCallback(() => {
        if (listening) setNotice("Dictado detenido.");
        recognitionRef.current?.stop();
        setListening(false);
        setOpen(false);
        window.requestAnimationFrame(() => toggleRef.current?.focus());
    }, [listening]);

    useEffect(() => {
        if (!open) return undefined;

        function handleKeyDown(event) {
            if (event.key === "Escape" && !event.defaultPrevented) {
                event.preventDefault();
                closePanel();
            }
        }

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [closePanel, open]);

    function startVoiceInput() {
        const SpeechRecognition =
            window.SpeechRecognition ?? window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            setNotice(
                "El dictado por voz no está disponible en este navegador. Puedes escribir tu mensaje.",
            );
            return;
        }

        if (listening) {
            recognitionRef.current?.stop();
            setNotice("Dictado detenido.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.lang = "es-CO";
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognition.onstart = () => {
            setListening(true);
            setNotice("Escuchando…");
        };
        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            setDraft((current) =>
                `${current}${current ? " " : ""}${transcript}`,
            );
            setNotice("Transcripción añadida. Revísala antes de enviar.");
            inputRef.current?.focus();
        };
        recognition.onerror = () => {
            setNotice(
                "No se pudo completar el dictado. Intenta de nuevo o escribe tu mensaje.",
            );
        };
        recognition.onend = () => setListening(false);
        recognitionRef.current = recognition;

        try {
            recognition.start();
        } catch {
            setListening(false);
            setNotice(
                "No se pudo iniciar el dictado. Intenta de nuevo o escribe tu mensaje.",
            );
        }
    }

    function handleSubmit(event) {
        event.preventDefault();
        const message = draft.trim();
        if (!message) return;

        recognitionRef.current?.stop();
        setListening(false);
        setMessages((current) => [
            ...current,
            { id: `${Date.now()}-${current.length}`, text: message },
        ]);
        setDraft("");
        setNotice("Demo: el mensaje no se envió a Gemini ni se guardó.");
    }

    return (
        <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
            <AnimatePresence initial={false}>
                {open && (
                    <motion.section
                        id="assistant-chat-panel"
                        role="dialog"
                        aria-modal="false"
                        aria-labelledby="assistant-chat-title"
                        initial={
                            shouldReduceMotion
                                ? { opacity: 0 }
                                : { opacity: 0, y: 12, scale: 0.98 }
                        }
                        animate={
                            shouldReduceMotion
                                ? { opacity: 1 }
                                : { opacity: 1, y: 0, scale: 1 }
                        }
                        exit={
                            shouldReduceMotion
                                ? { opacity: 0 }
                                : { opacity: 0, y: 8, scale: 0.98 }
                        }
                        transition={{
                            duration: shouldReduceMotion ? 0.01 : 0.22,
                            ease: [0.22, 1, 0.36, 1],
                        }}
                        style={{ transformOrigin: "bottom right" }}
                        className="mb-3 flex h-136 max-h-[calc(100dvh-6rem)] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20 sm:w-96"
                    >
                        <header className="flex items-start justify-between gap-4 bg-slate-900 px-5 py-4 text-white">
                            <div>
                                <h2
                                    id="assistant-chat-title"
                                    className="font-bold tracking-tight"
                                >
                                    Asistente avícola
                                </h2>
                                <p className="mt-1 text-xs text-white/70">
                                    Vista previa · sin conexión con IA
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closePanel}
                                aria-label="Cerrar asistente"
                                className="grid size-9 shrink-0 place-items-center rounded-xl text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                            >
                                <svg
                                    aria-hidden="true"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    className="size-5"
                                >
                                    <path
                                        d="m6 6 12 12M18 6 6 18"
                                        stroke="currentColor"
                                        strokeLinecap="round"
                                        strokeWidth="1.8"
                                    />
                                </svg>
                            </button>
                        </header>

                        <div
                            ref={conversationRef}
                            aria-live="polite"
                            aria-relevant="additions"
                            data-lenis-prevent
                            className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-cream/25 p-4"
                        >
                            <p className="max-w-[85%] wrap-break-word rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-sm leading-5 text-slate-700 shadow-sm">
                                Aquí podrás consultar registros e indicadores
                                cuando se conecte el asistente.
                            </p>
                            {messages.map((message) => (
                                <p
                                    className="ml-auto max-w-[85%] wrap-break-word rounded-2xl rounded-br-sm bg-olive px-4 py-3 text-sm leading-5 text-slate-900"
                                    key={message.id}
                                >
                                    {message.text}
                                </p>
                            ))}
                            {messages.length === 0 && (
                                <div className="flex flex-wrap gap-2 pt-1">
                                    {[
                                        "Consultar mis lotes",
                                        "Revisar indicadores",
                                    ].map((suggestion) => (
                                        <button
                                            key={suggestion}
                                            type="button"
                                            onClick={() => {
                                                setDraft(suggestion);
                                                inputRef.current?.focus();
                                            }}
                                            className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-olive/40 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive"
                                        >
                                            {suggestion}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <form
                            onSubmit={handleSubmit}
                            className="border-t border-slate-200 bg-white p-3"
                        >
                            <label className="sr-only" htmlFor="assistant-chat-input">
                                Escribe tu mensaje
                            </label>
                            <div className="flex items-end gap-2">
                                <textarea
                                    id="assistant-chat-input"
                                    ref={inputRef}
                                    value={draft}
                                    onChange={(event) =>
                                        setDraft(event.target.value)
                                    }
                                    onKeyDown={(event) => {
                                        if (
                                            event.key === "Enter" &&
                                            !event.shiftKey
                                        ) {
                                            event.preventDefault();
                                            event.currentTarget.form?.requestSubmit();
                                        }
                                    }}
                                    rows={1}
                                    maxLength={500}
                                    placeholder="Escribe una pregunta..."
                                    className="max-h-24 min-h-11 min-w-0 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-olive focus:ring-2 focus:ring-olive/20"
                                />
                                <button
                                    type="button"
                                    onClick={startVoiceInput}
                                    aria-label={
                                        listening
                                            ? "Detener dictado por voz"
                                            : "Dictar mensaje por voz"
                                    }
                                    aria-pressed={listening}
                                    className={`grid size-11 shrink-0 place-items-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive ${
                                        listening
                                            ? "border-red-200 bg-red-50 text-red-700"
                                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                                    }`}
                                >
                                    <svg
                                        aria-hidden="true"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="size-5"
                                    >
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
                                    disabled={!draft.trim()}
                                    aria-label="Enviar mensaje de prueba"
                                    className="grid size-11 shrink-0 place-items-center rounded-xl bg-olive text-slate-900 transition hover:bg-sage focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <svg
                                        aria-hidden="true"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        className="size-5"
                                    >
                                        <path
                                            d="m4 12 16-8-5.5 16-2.8-6.2L4 12Z"
                                            stroke="currentColor"
                                            strokeLinejoin="round"
                                            strokeWidth="1.7"
                                        />
                                        <path
                                            d="m11.7 13.8 4.1-4.1"
                                            stroke="currentColor"
                                            strokeLinecap="round"
                                            strokeWidth="1.7"
                                        />
                                    </svg>
                                </button>
                            </div>
                            {notice && (
                                <p
                                    role="status"
                                    className="mt-2 px-1 text-xs leading-5 text-slate-500"
                                >
                                    {notice}
                                </p>
                            )}
                            <p className="mt-1 px-1 text-xs leading-4 text-slate-500">
                                No se envían mensajes a Gemini ni se guardan en la
                                app. El dictado usa el servicio de voz del navegador.
                            </p>
                        </form>
                    </motion.section>
                )}
            </AnimatePresence>

            <motion.button
                ref={toggleRef}
                type="button"
                onClick={() => {
                    if (open) {
                        closePanel();
                    } else {
                        setOpen(true);
                    }
                }}
                aria-label={
                    open
                        ? "Cerrar asistente de ejemplo"
                        : "Abrir asistente de ejemplo"
                }
                aria-expanded={open}
                aria-controls={open ? "assistant-chat-panel" : undefined}
                whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
                transition={{
                    duration: shouldReduceMotion ? 0 : 0.16,
                    ease: "easeOut",
                }}
                className="ml-auto grid size-14 place-items-center rounded-full bg-slate-900 text-white shadow-lg shadow-slate-900/20 transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2"
            >
                {open ? (
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="size-6"
                    >
                        <path
                            d="m6 6 12 12M18 6 6 18"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeWidth="1.8"
                        />
                    </svg>
                ) : (
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="size-6"
                    >
                        <path
                            d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-2 2v-5.5A7.5 7.5 0 1 1 20 11.5Z"
                            stroke="currentColor"
                            strokeLinejoin="round"
                            strokeWidth="1.7"
                        />
                        <path
                            d="M8 11.5h8"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeWidth="1.7"
                        />
                    </svg>
                )}
            </motion.button>
        </div>
    );
}
