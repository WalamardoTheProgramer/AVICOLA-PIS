import { motion } from "motion/react";
import { useJarvis } from "../context/JarvisContext.jsx";
import JarvisChickenAvatar from "./JarvisChickenAvatar.jsx";

export default function MascotGreeting({ name }) {
    const {
        jarvisState,
        audioLevel,
        theme,
        setWidgetOpen,
        bridgeStatus,
    } = useJarvis();

    const bubbleText =
        jarvisState === "speaking"
            ? "Reportando análisis, señor…"
            : jarvisState === "listening"
              ? "Lo escucho, señor…"
              : jarvisState === "thinking"
                ? "Procesando su orden…"
                : `¡Hola, ${name}! Soy JARVIS. ¿Qué hacemos hoy?`;

    return (
        <div className="flex flex-col items-center md:justify-center">
            <div className="relative mx-auto w-fit max-w-52">
                <span
                    aria-hidden="true"
                    className="absolute -left-2 top-1/2 size-8 -translate-y-1/2 rounded-full bg-white shadow-sm"
                />
                <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-2 size-8 rounded-full bg-white shadow-sm"
                />
                <motion.button
                    type="button"
                    onClick={() => setWidgetOpen(true)}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                        duration: 0.32,
                        delay: 0.12,
                        ease: [0.22, 1, 0.36, 1],
                    }}
                    className="relative wrap-break-word rounded-3xl bg-white px-5 py-3 text-center text-sm font-semibold leading-5 text-slate-900 shadow-sm transition hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive"
                >
                    {bubbleText}
                </motion.button>
            </div>
            <div
                aria-hidden="true"
                className="flex h-5 flex-col items-center justify-center gap-0.5"
            >
                <span className="size-2 rounded-full bg-white" />
                <span className="size-1.5 rounded-full bg-white" />
            </div>
            <JarvisChickenAvatar
                state={jarvisState}
                audioLevel={audioLevel}
                theme={theme}
                size="lg"
                showStatus
                badgeText={
                    bridgeStatus.online
                        ? `JARVIS · ${bridgeStatus.toolsCount} tools`
                        : "JARVIS · Click aquí"
                }
                onClick={() => setWidgetOpen(true)}
            />
        </div>
    );
}
