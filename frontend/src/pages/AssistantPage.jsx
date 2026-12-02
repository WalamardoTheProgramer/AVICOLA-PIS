import { useState } from "react";
import AppNavigation from "../components/AppNavigation.jsx";

export default function AssistantPage() {
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");
    const [notice, setNotice] = useState(
        "El asistente de Gemini todavía no está conectado. Puedes probar la transcripción por voz; el texto no se enviará ni guardará.",
    );
    const [listening, setListening] = useState(false);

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
        recognition.onend = () => setListening(false);
        recognition.start();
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
            "Mensaje conservado solo en esta pantalla. No se envió porque falta conectar el endpoint de Gemini.",
        );
    }

    return (
        <>
            <AppNavigation />
            <main className="mx-auto my-6 max-w-5xl">
                <h1 className="text-2xl">Asistente de la finca (demo)</h1>
                <p>
                    Escribe o dicta una pregunta. Antes de guardar cualquier
                    dato dictado, el asistente deberá pedir confirmación.
                </p>
                <section
                    className="my-4 min-h-24 border p-4"
                    aria-label="Conversación"
                >
                    {messages.length === 0 ? (
                        <p>
                            La conversación aparecerá aquí.
                        </p>
                    ) : (
                        <ol>
                            {messages.map((message) => (
                                <li
                                    className="my-2 border p-2"
                                    key={message.id}
                                >
                                    <strong>Tú:</strong> {message.text}
                                </li>
                            ))}
                        </ol>
                    )}
                </section>
                <form className="my-4 grid gap-2" onSubmit={handleSubmit}>
                    <label
                        className="font-medium"
                        htmlFor="assistant-message"
                    >
                        Mensaje
                    </label>
                    <textarea
                        className="w-full border px-2 py-1"
                        id="assistant-message"
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        rows={4}
                    />
                    <button
                        className="w-fit border px-3 py-2"
                        type="button"
                        onClick={startVoiceInput}
                        disabled={listening}
                    >
                        {listening ? "Escuchando…" : "Hablar"}
                    </button>
                    <button
                        className="w-fit border px-3 py-2"
                        type="submit"
                        disabled={!text.trim()}
                    >
                        Añadir mensaje
                    </button>
                </form>
                <p
                    className="my-3 border p-3"
                    role="status"
                >
                    {notice}
                </p>
            </main>
        </>
    );
}
