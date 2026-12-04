import { useEffect, useRef, useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";
import MascotNote from "../components/MascotNote.jsx";
import PageLayout, {
    cardClassName,
    inputClassName,
    primaryButtonClassName,
    secondaryButtonClassName,
} from "../components/PageLayout.jsx";

export default function AssistantPage() {
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");
    const [notice, setNotice] = useState("");
    const [listening, setListening] = useState(false);
    const recognitionRef = useRef(null);

    useEffect(
        () => () => {
            recognitionRef.current?.abort();
        },
        [],
    );

    function startVoiceInput() {
        const SpeechRecognition =
            window.SpeechRecognition ?? window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setNotice(
                "Este navegador no ofrece reconocimiento de voz. Puedes escribir tu mensaje.",
            );
            return;
        }

        const recognition = new SpeechRecognition();
        recognitionRef.current = recognition;
        recognition.lang = "es";
        recognition.interimResults = false;
        recognition.onstart = () => {
            setListening(true);
            setNotice("Escuchando…");
        };
        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            setText(
                (current) => `${current}${current ? " " : ""}${transcript}`,
            );
            setNotice(
                "Transcripción añadida al campo. Revísala antes de enviar.",
            );
        };
        recognition.onerror = () =>
            setNotice(
                "No se pudo completar la transcripción. Intenta de nuevo o escribe el mensaje.",
            );
        recognition.onend = () => {
            recognitionRef.current = null;
            setListening(false);
        };
        try {
            recognition.start();
        } catch {
            recognitionRef.current = null;
            setListening(false);
            setNotice(
                "No se pudo iniciar el reconocimiento de voz. Revisa los permisos del navegador.",
            );
        }
    }

    function stopVoiceInput() {
        recognitionRef.current?.stop();
        setNotice("Transcripción detenida. Puedes seguir escribiendo.");
    }

    function handleSubmit(event) {
        event.preventDefault();
        const message = text.trim();
        if (!message) return;

        setMessages((current) => [
            ...current,
            { id: crypto.randomUUID(), text: message },
        ]);
        setText("");
        setNotice(
            "Este mensaje solo se muestra en esta demostración: todavía no se envía al asistente.",
        );
    }

    return (
        <>
            <AppNavigation />
            <PageLayout
                eyebrow="Asistente"
                title="Asistente de la finca"
                description="Un espacio de prueba para escribir o dictar consultas sobre la operación."
                aside={
                    <MascotNote message="Revisa el texto dictado antes de añadirlo a la conversación." />
                }
            >
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
                    Demostración de interfaz: Gemini aún no está conectado. Los
                    mensajes se mantienen solo en esta pantalla y no reciben una
                    respuesta automática.
                </p>
                <section
                    className={`${cardClassName} flex min-h-80 flex-col p-4 sm:min-h-96 sm:p-6`}
                    aria-label="Conversación de demostración"
                    aria-live="polite"
                >
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                            <h2 className="font-bold text-slate-900">
                                Conversación
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                Solo visible durante esta sesión de pantalla
                            </p>
                        </div>
                        {messages.length > 0 && (
                            <button
                                className={secondaryButtonClassName}
                                type="button"
                                onClick={() => {
                                    setMessages([]);
                                    setNotice(
                                        "Se limpió la conversación de esta pantalla.",
                                    );
                                }}
                            >
                                Limpiar
                            </button>
                        )}
                    </div>
                    <div className="flex-1 py-4">
                        {messages.length === 0 ? (
                            <div className="flex min-h-48 items-center justify-center rounded-xl bg-cream/60 px-5 text-center">
                                <p className="max-w-sm text-sm leading-6 text-slate-600">
                                    Escribe una consulta para probar la
                                    interfaz. Aún no será enviada ni respondida
                                    por una IA.
                                </p>
                            </div>
                        ) : (
                            <ol className="space-y-3">
                                {messages.map((message) => (
                                    <li
                                        className="ml-auto max-w-[90%] rounded-2xl rounded-br-md bg-olive/20 px-4 py-3 text-sm leading-6 text-slate-900 sm:max-w-[80%]"
                                        key={message.id}
                                    >
                                        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-600">
                                            Tú
                                        </p>
                                        <p className="whitespace-pre-wrap wrap-break-word">
                                            {message.text}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>
                    <form
                        className="border-t border-slate-100 pt-4"
                        onSubmit={handleSubmit}
                    >
                        <label
                            className="mb-2 block text-sm font-semibold text-slate-800"
                            htmlFor="assistant-message"
                        >
                            Escribe tu consulta
                        </label>
                        <textarea
                            className={`${inputClassName} min-h-28 resize-y`}
                            id="assistant-message"
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                            maxLength={2000}
                            placeholder="Ej.: ¿Qué datos debo revisar en el lote?"
                            rows={4}
                        />
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                            El dictado depende del navegador y sus permisos; el
                            audio puede procesarse mediante sus servicios.
                            Revisa la transcripción antes de añadirla.
                        </p>
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <button
                                className={secondaryButtonClassName}
                                type="button"
                                aria-pressed={listening}
                                onClick={
                                    listening
                                        ? stopVoiceInput
                                        : startVoiceInput
                                }
                            >
                                {listening
                                    ? "Detener dictado"
                                    : "Dictar por voz"}
                            </button>
                            <button
                                className={primaryButtonClassName}
                                type="submit"
                                disabled={!text.trim()}
                            >
                                Añadir a la conversación
                            </button>
                        </div>
                    </form>
                </section>
                {notice && (
                    <p
                        className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700"
                        role="status"
                    >
                        {notice}
                    </p>
                )}
            </PageLayout>
        </>
    );
}
