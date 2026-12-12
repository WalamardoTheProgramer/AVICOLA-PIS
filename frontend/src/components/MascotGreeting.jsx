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
                : `Hola, ${name}. Soy JARVIS. ¿Qué analizamos hoy?`;

    return (
        <div className="flex flex-col items-center md:justify-center">
            <motion.button
                type="button"
                onClick={() => setWidgetOpen(true)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                    duration: 0.36,
                    delay: 0.1,
                    ease: [0.22, 1, 0.36, 1],
                }}
                className="relative mb-3 max-w-56 wrap-break-word rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center text-xs font-medium leading-5 text-white backdrop-blur-md transition hover:border-white/35 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-green"
            >
                {bubbleText}
            </motion.button>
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
