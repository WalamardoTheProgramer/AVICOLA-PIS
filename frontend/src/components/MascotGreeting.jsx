import { motion } from "motion/react";
import { useJarvis } from "../context/JarvisContext.jsx";
import JarvisChickenAvatar from "./JarvisChickenAvatar.jsx";

export default function MascotGreeting({ name }) {
    const {
        jarvisState,
        audioLevel,
        theme,
        setWidgetOpen,
        startListening,
        stopAllAudio,
        sendMessage,
        bridgeStatus,
    } = useJarvis();

    const isListening = jarvisState === "listening";

    const bubbleText =
        jarvisState === "speaking"
            ? "Reportando análisis, señor…"
            : jarvisState === "listening"
              ? "Lo escucho, señor…"
              : jarvisState === "thinking"
                ? "Procesando su orden…"
                : `Hola, ${name}. Estoy listo.`;

    return (
        <div className="flex flex-col items-center justify-center">
            <motion.button
                type="button"
                onClick={() => setWidgetOpen(true)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                    duration: 0.36,
                    delay: 0.08,
                    ease: [0.22, 1, 0.36, 1],
                }}
                className="mb-2 max-w-60 rounded-full border border-ink/12 bg-white/85 px-4 py-1.5 text-center text-xs font-semibold text-ink shadow-xs backdrop-blur-md transition hover:border-ink hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
            >
                {bubbleText}
            </motion.button>

            <JarvisChickenAvatar
                state={jarvisState}
                audioLevel={audioLevel}
                theme={theme}
                size="xl"
                surface="light"
                showStatus
                badgeText={
                    bridgeStatus.online
                        ? `JARVIS · ${bridgeStatus.toolsCount} funciones`
                        : "JARVIS · Abrir chat"
                }
                onClick={() => setWidgetOpen(true)}
            />

            {/* Direct Presentation & Voice Pills right under the main star */}
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                <button
                    type="button"
                    onClick={() => {
                        setWidgetOpen(true);
                        if (isListening) {
                            stopAllAudio();
                        } else {
                            startListening();
                        }
                    }}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                        isListening
                            ? "bg-red-600 text-white animate-pulse"
                            : "bg-ink text-plaster hover:bg-olive hover:text-ink"
                    }`}
                >
                    {isListening ? "Detener voz" : "Hablar con JARVIS"}
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setWidgetOpen(true);
                        sendMessage("Jarvis, preséntate");
                    }}
                    className="rounded-full border border-ink/18 bg-white/80 px-4 py-1.5 text-xs font-semibold text-ink backdrop-blur-sm transition hover:border-ink hover:bg-white"
                >
                    Preséntate ↘
                </button>
            </div>
        </div>
    );
}
