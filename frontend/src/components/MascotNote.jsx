import { useJarvis } from "../context/JarvisContext.jsx";
import JarvisChickenAvatar from "./JarvisChickenAvatar.jsx";

export default function MascotNote({ message, className = "" }) {
    const { jarvisState, audioLevel, theme, setWidgetOpen } = useJarvis();

    return (
        <aside
            aria-label="Asistente Pollo JARVIS"
            className={`flex w-fit max-w-56 flex-col items-center ${className}`}
        >
            <button
                type="button"
                onClick={() => setWidgetOpen(true)}
                className="mb-2 rounded-2xl border border-ink/12 bg-white/90 px-4 py-2 text-center text-xs font-medium leading-5 text-ink shadow-xs backdrop-blur-sm transition hover:border-ink hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            >
                {message}
            </button>
            <JarvisChickenAvatar
                state={jarvisState}
                audioLevel={audioLevel}
                theme={theme}
                size="sm"
                onClick={() => setWidgetOpen(true)}
            />
        </aside>
    );
}
