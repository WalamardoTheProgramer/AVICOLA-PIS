import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { jarvisBridge } from "../jarvisBridge.js";
import { useSession } from "./SessionContext.jsx";
import { JARVIS_THEMES } from "../components/JarvisChickenAvatar.jsx";

const JarvisContext = createContext(null);

export function useJarvis() {
    return useContext(JarvisContext);
}

const STORAGE_THEME_KEY = "jarvis_avicola_theme";
const STORAGE_TTS_KEY = "jarvis_avicola_tts";
const STORAGE_VOICE_KEY = "jarvis_avicola_voice_v2";
const STORAGE_FISH_MODEL_KEY = "jarvis_avicola_fish_model_v2";
const STORAGE_MODE_KEY = "jarvis_avicola_normal_mode_v1";
const STORAGE_AVICOLA_VOICE_BACKUP_KEY = "jarvis_avicola_voice_backup_v1";

export const DR_DOOM_FISH_MODEL_ID = "1177f1b1eef64faaac6189c86b33f265";

export const JARVIS_VOICES_CATALOG = [
    { id: "fish_audio", gender: "Clonada", provider: "Fish Audio", label: "Fish Audio (Tu Voz Clonada / J.A.R.V.I.S. Latino)" },
    { id: "Charon", gender: "Masculina", provider: "Gemini", label: "Charon — Masculina (Profunda y formal)" },
    { id: "Fenrir", gender: "Masculina", provider: "Gemini", label: "Fenrir — Masculina (Grave y autoritaria)" },
    { id: "Orus", gender: "Masculina", provider: "Gemini", label: "Orus — Masculina (Clásica y equilibrada)" },
    { id: "Puck", gender: "Masculina", provider: "Gemini", label: "Puck — Masculina (Ágil y conversacional)" },
    { id: "Aoede", gender: "Femenina", provider: "Gemini", label: "Aoede — Femenina (Cálida y sofisticada)" },
    { id: "Kore", gender: "Femenina", provider: "Gemini", label: "Kore — Femenina (Suave y precisa)" },
    { id: "Leda", gender: "Femenina", provider: "Gemini", label: "Leda — Femenina (Clara y natural)" },
    { id: "Zephyr", gender: "Femenina", provider: "Gemini", label: "Zephyr — Femenina (Dinámica y expresiva)" },
];

export const FISH_MODELS_CATALOG = [
    { id: "1177f1b1eef64faaac6189c86b33f265", label: "Dr. Doom (Voz Clonada)" },
    { id: "25f7a79693254c1a81173e7d6071af1a", label: "Asistente Pollo Avícola (Tu Voz Clonada)" },
    { id: "50c59087efe8430b8b68f5ea0392359d", label: "Simon / Goku Latino (Voz Clonada)" },
    { id: "408fef98d3054a3995bd07ba35e481ac", label: "Simon / Goku v2 (Voz Clonada)" },
    { id: "ae74d1059517440aa6e5d2d50598d179", label: "Jarvis Latino Oficial (Zlibaldo - Top #1)" },
    { id: "a728b3e3bda3425799f0555792b463ff", label: "Jarvis Latino Formal (César Tapia - Calma militar)" },
    { id: "543e8fb49194469e97efc20e962c8670", label: "Jarvis Latino Alternativo (Parrales)" },
];

const WELCOME_MESSAGE = {
    id: "jarvis-welcome",
    role: "assistant",
    text: "A su servicio, señor. ¿Qué necesita consultar o ejecutar hoy?",
    toolCalls: [],
    farmActionResults: [],
    generatedImages: [],
    timestamp: new Date().toISOString(),
};

export function JarvisProvider({ children }) {
    const { user } = useSession();
    const navigate = useNavigate();

    const [theme, setThemeState] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_THEME_KEY);
            return saved && JARVIS_THEMES[saved] ? saved : "gold";
        } catch {
            return "gold";
        }
    });
    const [ttsEnabled, setTtsEnabledState] = useState(() => {
        try {
            const saved = localStorage.getItem(STORAGE_TTS_KEY);
            return saved === null ? true : saved === "true";
        } catch {
            return true;
        }
    });
    const [voice, setVoiceState] = useState(() => {
        try {
            return localStorage.getItem(STORAGE_VOICE_KEY) || "fish_audio";
        } catch {
            return "fish_audio";
        }
    });
    const [fishModelId, setFishModelIdState] = useState(() => {
        try {
            return (
                localStorage.getItem(STORAGE_FISH_MODEL_KEY) ||
                "25f7a79693254c1a81173e7d6071af1a"
            );
        } catch {
            return "25f7a79693254c1a81173e7d6071af1a";
        }
    });
    const [voicesList, setVoicesList] = useState(JARVIS_VOICES_CATALOG);
    const [fishModelsList, setFishModelsList] = useState(FISH_MODELS_CATALOG);
    const [normalMode, setNormalModeState] = useState(() => {
        try {
            return localStorage.getItem(STORAGE_MODE_KEY) === "true";
        } catch {
            return false;
        }
    });
    const [liveMode, setLiveMode] = useState(false);
    const [widgetOpen, setWidgetOpen] = useState(false);
    const [jarvisState, setJarvisState] = useState("idle");
    const [audioLevel, setAudioLevel] = useState(0);
    const [messages, setMessages] = useState([WELCOME_MESSAGE]);
    const [notice, setNotice] = useState("");
    const [farmContext, setFarmContext] = useState(null);
    const [bridgeStatus, setBridgeStatus] = useState({
        online: false,
        checking: true,
        toolsCount: 0,
        nativeToolsCount: 0,
        avicolaToolsCount: 0,
        hasGemini: false,
        hasFishTts: false,
    });
    const [hologram, setHologram] = useState({
        open: false,
        url: "",
        html: "",
        imageUrl: "",
        title: "Holograma JARVIS",
    });

    const recognitionRef = useRef(null);
    const liveModeRef = useRef(false);
    const audioCtxRef = useRef(null);
    const activeSourceRef = useRef(null);
    const rafAudioRef = useRef(0);
    const micStreamRef = useRef(null);
    const sendMessageRef = useRef(null);
    const speechTokenRef = useRef(0);

    liveModeRef.current = liveMode;

    const setTheme = useCallback((nextTheme) => {
        const key = String(nextTheme || "gold").toLowerCase();
        if (!JARVIS_THEMES[key]) return;
        setThemeState(key);
        try {
            localStorage.setItem(STORAGE_THEME_KEY, key);
        } catch {
            // ignore storage errors
        }
    }, []);

    const setTtsEnabled = useCallback((enabled) => {
        const val = Boolean(enabled);
        setTtsEnabledState(val);
        try {
            localStorage.setItem(STORAGE_TTS_KEY, String(val));
        } catch {
            // ignore storage errors
        }
    }, []);

    const setVoice = useCallback((nextVoice, nextFishModel) => {
        const v = String(nextVoice || "fish_audio").trim();
        setVoiceState(v);
        try {
            localStorage.setItem(STORAGE_VOICE_KEY, v);
        } catch {
            // ignore
        }
        if (nextFishModel !== undefined && String(nextFishModel).trim()) {
            const m = String(nextFishModel).trim();
            setFishModelIdState(m);
            try {
                localStorage.setItem(STORAGE_FISH_MODEL_KEY, m);
            } catch {
                // ignore
            }
        }
        jarvisBridge.setVoiceConfig(v, nextFishModel).catch(() => {});
    }, []);

    const setFishModelId = useCallback(
        (nextModel) => {
            const m = String(nextModel || "").trim();
            if (!m) return;
            setFishModelIdState(m);
            try {
                localStorage.setItem(STORAGE_FISH_MODEL_KEY, m);
            } catch {
                // ignore
            }
            jarvisBridge.setVoiceConfig(voice, m).catch(() => {});
        },
        [voice],
    );

    const refreshBridgeHealth = useCallback(async () => {
        try {
            const info = await jarvisBridge.health();
            setBridgeStatus({
                online: true,
                checking: false,
                toolsCount: info.tools_count ?? 27,
                nativeToolsCount: info.native_tools_count ?? 13,
                avicolaToolsCount: info.avicola_tools_count ?? 14,
                hasGemini: Boolean(info.has_gemini),
                hasFishTts: Boolean(info.has_fish_tts),
            });
            jarvisBridge
                .voices()
                .then((vRes) => {
                    if (Array.isArray(vRes?.voices)) setVoicesList(vRes.voices);
                    if (Array.isArray(vRes?.fish_models))
                        setFishModelsList(vRes.fish_models);
                    if (!localStorage.getItem(STORAGE_VOICE_KEY) && vRes?.active_voice) {
                        setVoiceState(vRes.active_voice);
                    }
                    if (!localStorage.getItem(STORAGE_FISH_MODEL_KEY) && vRes?.active_fish_model) {
                        setFishModelIdState(vRes.active_fish_model);
                    }
                })
                .catch(() => {});
            return true;
        } catch {
            setBridgeStatus((prev) => ({
                ...prev,
                online: false,
                checking: false,
            }));
            return false;
        }
    }, []);

    const refreshFarmContext = useCallback(async () => {
        if (!user?.finca_id) {
            setFarmContext(null);
            return null;
        }
        try {
            const res = await api.jarvisContext(user.finca_id);
            setFarmContext(res.data ?? null);
            return res.data ?? null;
        } catch {
            return null;
        }
    }, [user?.finca_id]);

    useEffect(() => {
        refreshBridgeHealth();
        const interval = window.setInterval(refreshBridgeHealth, 25000);
        return () => window.clearInterval(interval);
    }, [refreshBridgeHealth]);

    useEffect(() => {
        if (user?.finca_id) {
            refreshFarmContext();
        } else {
            setFarmContext(null);
        }
    }, [user?.finca_id, refreshFarmContext]);

    const stopAudioVisualizer = useCallback(() => {
        if (rafAudioRef.current) {
            window.cancelAnimationFrame(rafAudioRef.current);
            rafAudioRef.current = 0;
        }
        setAudioLevel(0);
    }, []);

    const stopMicStream = useCallback(() => {
        if (micStreamRef.current) {
            micStreamRef.current.getTracks().forEach((t) => t.stop());
            micStreamRef.current = null;
        }
    }, []);

    const stopCurrentPlayback = useCallback(() => {
        stopAudioVisualizer();
        try {
            if (activeSourceRef.current) {
                activeSourceRef.current.onended = null;
                activeSourceRef.current.stop();
            }
        } catch {
            // ignore
        }
        activeSourceRef.current = null;
        try {
            window.speechSynthesis?.cancel();
        } catch {
            // ignore
        }
    }, [stopAudioVisualizer]);

    const stopAllAudio = useCallback(() => {
        speechTokenRef.current += 1;
        stopCurrentPlayback();
        stopMicStream();
        try {
            recognitionRef.current?.abort();
        } catch {
            // ignore
        }
        recognitionRef.current = null;
        setLiveMode(false);
        setJarvisState("idle");
        setNotice("Audio y escucha detenidos.");
    }, [stopCurrentPlayback, stopMicStream]);

    const speakWithBrowserFallback = useCallback(
        (text, onFinished, token = null) => {
            if (token !== null && token !== speechTokenRef.current) {
                return;
            }
            stopCurrentPlayback();
            if (!("speechSynthesis" in window) || !text) {
                setJarvisState("idle");
                onFinished?.();
                return;
            }
            try {
                const clean = text.replace(/[*_`#>]/g, "").slice(0, 900);
                const utter = new SpeechSynthesisUtterance(clean);
                utter.lang = "es-MX";
                utter.rate = 1.05;
                utter.pitch = 0.9;

                let pulseId = 0;
                utter.onstart = () => {
                    if (token !== null && token !== speechTokenRef.current) {
                        window.speechSynthesis.cancel();
                        return;
                    }
                    setJarvisState("speaking");
                    const tick = () => {
                        setAudioLevel(0.28 + Math.random() * 0.45);
                        pulseId = window.requestAnimationFrame(tick);
                    };
                    pulseId = window.requestAnimationFrame(tick);
                };
                const done = () => {
                    window.cancelAnimationFrame(pulseId);
                    setAudioLevel(0);
                    setJarvisState("idle");
                    onFinished?.();
                };
                utter.onend = done;
                utter.onerror = done;
                window.speechSynthesis.speak(utter);
            } catch {
                setJarvisState("idle");
                onFinished?.();
            }
        },
        [stopCurrentPlayback],
    );

    const playBase64Audio = useCallback(
        async (b64, mime, fallbackText, onFinished, token = null) => {
            if (token !== null && token !== speechTokenRef.current) {
                return;
            }
            if (!b64) {
                if (fallbackText) {
                    speakWithBrowserFallback(fallbackText, onFinished, token);
                } else {
                    setJarvisState("idle");
                    onFinished?.();
                }
                return;
            }

            try {
                const AudioCtx =
                    window.AudioContext || window.webkitAudioContext;
                if (!audioCtxRef.current) {
                    audioCtxRef.current = new AudioCtx();
                }
                const ctx = audioCtxRef.current;
                if (ctx.state === "suspended") {
                    await ctx.resume();
                }

                const bin = window.atob(b64);
                const bytes = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i += 1) {
                    bytes[i] = bin.charCodeAt(i);
                }
                const audioBuffer = await ctx.decodeAudioData(
                    bytes.buffer.slice(0),
                );

                // Cancel if a newer speech request superseded this one while decoding
                if (token !== null && token !== speechTokenRef.current) {
                    return;
                }
                // Stop any previously playing audio so two voices NEVER overlap
                stopCurrentPlayback();

                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;

                const analyser = ctx.createAnalyser();
                analyser.fftSize = 256;
                source.connect(analyser);
                analyser.connect(ctx.destination);

                const dataArray = new Uint8Array(analyser.frequencyBinCount);
                setJarvisState("speaking");

                const updateMeter = () => {
                    analyser.getByteTimeDomainData(dataArray);
                    let sum = 0;
                    for (let i = 0; i < dataArray.length; i += 1) {
                        const v = (dataArray[i] - 128) / 128;
                        sum += v * v;
                    }
                    const rms = Math.sqrt(sum / dataArray.length);
                    setAudioLevel(Math.min(1, rms * 3.4));
                    rafAudioRef.current = window.requestAnimationFrame(updateMeter);
                };

                activeSourceRef.current = source;
                source.onended = () => {
                    stopAudioVisualizer();
                    activeSourceRef.current = null;
                    setJarvisState("idle");
                    onFinished?.();
                };

                rafAudioRef.current = window.requestAnimationFrame(updateMeter);
                source.start(0);
            } catch {
                speakWithBrowserFallback(fallbackText, onFinished, token);
            }
        },
        [speakWithBrowserFallback, stopAudioVisualizer, stopCurrentPlayback],
    );

    const executeFarmActions = useCallback(
        async (actions) => {
            if (!Array.isArray(actions) || actions.length === 0) return [];
            const results = [];
            let shouldRefresh = false;

            for (const act of actions) {
                const type = act?.type;
                const p = act?.payload || {};
                try {
                    if (type === "navigate" && p.route) {
                        navigate(p.route);
                        results.push({ type, ok: true, detail: `Navegó a ${p.route}` });
                    } else if (!user?.finca_id) {
                        results.push({ type, ok: false, detail: "Sin sesión de finca activa" });
                    } else if (type === "avicola_create_lot") {
                        const res = await api.createLot(user.finca_id, {
                            galpon_id: Number(p.galpon_id),
                            linea_id: Number(p.linea_id),
                            fecha_ingreso: p.fecha_ingreso,
                            edad_ingreso_dias: Number(p.edad_ingreso_dias ?? 1),
                            poblacion_inicial: Number(p.poblacion_inicial),
                        });
                        shouldRefresh = true;
                        results.push({
                            type,
                            ok: true,
                            detail: `Lote #${res.data?.lote_id ?? ""} creado`,
                        });
                    } else if (type === "avicola_close_lot") {
                        await api.closeLot(user.finca_id, Number(p.lote_id));
                        shouldRefresh = true;
                        results.push({ type, ok: true, detail: `Lote #${p.lote_id} cerrado` });
                    } else if (type === "avicola_create_daily_record") {
                        const res = await api.createDailyRecord(
                            user.finca_id,
                            Number(p.lote_id),
                            {
                                fecha: p.fecha,
                                edad_lote_dias: Number(p.edad_lote_dias),
                                mortalidad_dia: Number(p.mortalidad_dia ?? 0),
                                descarte_dia: Number(p.descarte_dia ?? 0),
                                causa_baja_principal: p.causa_baja_principal ?? null,
                                alimento_servido_kg: Number(p.alimento_servido_kg),
                                agua_consumida_lt:
                                    p.agua_consumida_lt != null
                                        ? Number(p.agua_consumida_lt)
                                        : null,
                                huevos_totales: Number(p.huevos_totales ?? 0),
                                huevos_rotos_sucios: Number(p.huevos_rotos_sucios ?? 0),
                                estado_cama: p.estado_cama ?? "SECA",
                                manejo_cortinas: p.manejo_cortinas ?? "SEMIABIERTAS",
                                signos_observados: p.signos_observados ?? null,
                                nota_galponero: p.nota_galponero ?? null,
                            },
                        );
                        shouldRefresh = true;
                        results.push({
                            type,
                            ok: true,
                            detail: res.message ?? `Registro diario guardado en lote #${p.lote_id}`,
                        });
                    } else if (type === "avicola_create_weighing") {
                        await api.createWeighing(user.finca_id, Number(p.lote_id), {
                            fecha: p.fecha,
                            edad_lote_dias: Number(p.edad_lote_dias),
                            aves_muestreadas: Number(p.aves_muestreadas),
                            peso_promedio_g: Number(p.peso_promedio_g),
                            uniformidad_pct:
                                p.uniformidad_pct != null
                                    ? Number(p.uniformidad_pct)
                                    : null,
                        });
                        shouldRefresh = true;
                        results.push({
                            type,
                            ok: true,
                            detail: `Pesaje registrado en lote #${p.lote_id}`,
                        });
                    } else if (type === "avicola_create_sanitary_event") {
                        await api.createEvent(user.finca_id, Number(p.lote_id), {
                            fecha: p.fecha,
                            tipo_evento: p.tipo_evento,
                            descripcion: p.descripcion,
                            observacion: p.observacion ?? null,
                        });
                        shouldRefresh = true;
                        results.push({
                            type,
                            ok: true,
                            detail: `Evento ${p.tipo_evento} registrado en lote #${p.lote_id}`,
                        });
                    } else if (type === "avicola_create_action_plan") {
                        const res = await api.createActionPlan(user.finca_id, {
                            lote_id: Number(p.lote_id),
                            titulo: p.titulo,
                            descripcion: p.descripcion,
                            responsable_usuario_id: Number(p.responsable_usuario_id),
                            prioridad: p.prioridad,
                            fecha_limite: p.fecha_limite,
                        });
                        shouldRefresh = true;
                        results.push({
                            type,
                            ok: true,
                            detail: `Plan de acción #${res.data?.plan_id ?? ""} creado`,
                        });
                    } else if (type === "avicola_update_action_plan") {
                        await api.updateActionPlan(
                            user.finca_id,
                            Number(p.plan_id),
                            p.estado,
                        );
                        shouldRefresh = true;
                        results.push({
                            type,
                            ok: true,
                            detail: `Plan #${p.plan_id} -> ${p.estado}`,
                        });
                    } else if (type === "avicola_save_recommendation") {
                        await api.createRecommendation(user.finca_id, {
                            lote_id: Number(p.lote_id),
                            nivel_alerta: p.nivel_alerta,
                            diagnostico_ia: p.diagnostico_ia,
                            acciones_sugeridas: p.acciones_sugeridas,
                        });
                        shouldRefresh = true;
                        results.push({
                            type,
                            ok: true,
                            detail: `Diagnóstico IA (${p.nivel_alerta}) guardado en lote #${p.lote_id}`,
                        });
                    } else if (type === "avicola_create_worker") {
                        await api.createWorker(user.finca_id, {
                            nombre: p.nombre,
                            email: p.email,
                            password: p.password,
                        });
                        shouldRefresh = true;
                        results.push({
                            type,
                            ok: true,
                            detail: `Trabajador ${p.nombre} creado`,
                        });
                    } else if (type === "avicola_toggle_worker") {
                        await api.setUserActive(
                            user.finca_id,
                            Number(p.usuario_id),
                            Boolean(p.activo),
                        );
                        shouldRefresh = true;
                        results.push({
                            type,
                            ok: true,
                            detail: `Usuario #${p.usuario_id} ${p.activo ? "activado" : "desactivado"}`,
                        });
                    }
                } catch (err) {
                    results.push({
                        type,
                        ok: false,
                        detail: err?.message ?? "Error ejecutando acción en finca",
                    });
                }
            }

            if (shouldRefresh) {
                refreshFarmContext();
            }
            return results;
        },
        [navigate, refreshFarmContext, user?.finca_id],
    );

    const applyUiEffects = useCallback(
        (effects) => {
            const images = [];
            for (const eff of effects || []) {
                if (eff.type === "theme" && eff.theme) {
                    setTheme(eff.theme);
                } else if (eff.type === "voice" && eff.voice) {
                    setVoiceState(eff.voice);
                    try {
                        localStorage.setItem(STORAGE_VOICE_KEY, eff.voice);
                    } catch {
                        // ignore
                    }
                    if (eff.fish_model_id) {
                        setFishModelIdState(eff.fish_model_id);
                        try {
                            localStorage.setItem(
                                STORAGE_FISH_MODEL_KEY,
                                eff.fish_model_id,
                            );
                        } catch {
                            // ignore
                        }
                    }
                } else if (eff.type === "state" && eff.state) {
                    setJarvisState(eff.state);
                } else if (eff.type === "generated_image" && eff.url) {
                    images.push({ url: eff.url, prompt: eff.prompt || "" });
                    setHologram({
                        open: true,
                        url: "",
                        html: "",
                        imageUrl: eff.url,
                        title: eff.prompt || "Imagen generada por JARVIS",
                    });
                } else if (eff.type === "hologram") {
                    setHologram({
                        open: true,
                        url: eff.url || "",
                        html: eff.html || "",
                        imageUrl: "",
                        title: "Proyección Holográfica JARVIS",
                    });
                }
            }
            return images;
        },
        [setTheme],
    );

    const startListening = useCallback(
        async (onTranscriptOnly) => {
            const SpeechRecognition =
                window.SpeechRecognition ?? window.webkitSpeechRecognition;
            if (!SpeechRecognition) {
                setNotice(
                    "El reconocimiento de voz no está disponible en este navegador. Puedes escribir tu orden.",
                );
                return;
            }

            try {
                recognitionRef.current?.abort();
            } catch {
                // ignore
            }

            // Optional mic amplitude meter so the chick visually reacts to user's voice
            try {
                if (navigator.mediaDevices?.getUserMedia) {
                    const stream = await navigator.mediaDevices.getUserMedia({
                        audio: true,
                    });
                    micStreamRef.current = stream;
                    const AudioCtx =
                        window.AudioContext || window.webkitAudioContext;
                    if (!audioCtxRef.current) {
                        audioCtxRef.current = new AudioCtx();
                    }
                    const ctx = audioCtxRef.current;
                    if (ctx.state === "suspended") await ctx.resume();
                    const src = ctx.createMediaStreamSource(stream);
                    const analyser = ctx.createAnalyser();
                    analyser.fftSize = 128;
                    src.connect(analyser);
                    const arr = new Uint8Array(analyser.frequencyBinCount);
                    const tick = () => {
                        if (!micStreamRef.current) return;
                        analyser.getByteTimeDomainData(arr);
                        let s = 0;
                        for (let i = 0; i < arr.length; i += 1) {
                            const v = (arr[i] - 128) / 128;
                            s += v * v;
                        }
                        setAudioLevel(Math.min(1, Math.sqrt(s / arr.length) * 4));
                        rafAudioRef.current = window.requestAnimationFrame(tick);
                    };
                    rafAudioRef.current = window.requestAnimationFrame(tick);
                }
            } catch {
                // Mic visualizer is optional; speech recognition still runs
            }

            const recognition = new SpeechRecognition();
            recognitionRef.current = recognition;
            recognition.lang = "es-CO";
            recognition.interimResults = false;
            recognition.maxAlternatives = 1;

            recognition.onstart = () => {
                setJarvisState("listening");
                setNotice("Escuchando su orden, señor…");
            };

            recognition.onresult = (event) => {
                const transcript = event.results?.[0]?.[0]?.transcript?.trim();
                stopAudioVisualizer();
                stopMicStream();
                if (transcript) {
                    if (onTranscriptOnly) {
                        onTranscriptOnly(transcript);
                        setJarvisState("idle");
                        setNotice("Transcripción lista.");
                    } else {
                        sendMessageRef.current?.(transcript);
                    }
                }
            };

            recognition.onerror = (err) => {
                stopAudioVisualizer();
                stopMicStream();
                setJarvisState("idle");
                if (err?.error !== "aborted") {
                    setNotice("No se captó voz clara. Intente de nuevo.");
                }
            };

            recognition.onend = () => {
                recognitionRef.current = null;
                stopAudioVisualizer();
                stopMicStream();
                setJarvisState((prev) => (prev === "listening" ? "idle" : prev));
            };

            try {
                recognition.start();
            } catch {
                stopAudioVisualizer();
                stopMicStream();
                setJarvisState("idle");
                setNotice("No se pudo activar el micrófono.");
            }
        },
        [stopAudioVisualizer, stopMicStream],
    );

    const sendMessage = useCallback(
        async (rawText, attachments = []) => {
            const text = String(rawText || "").trim();
            if (!text && (!attachments || attachments.length === 0)) return;

            const normalized = text
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "");
            if (
                [
                    "detente",
                    "para",
                    "silencio",
                    "callate",
                    "stop",
                    "cancela todo",
                ].some((p) => normalized === p || normalized === `${p} jarvis`)
            ) {
                stopAllAudio();
                return;
            }

            const userMsg = {
                id: `${Date.now()}-u`,
                role: "user",
                text: text || `Adjunto: ${attachments.map((a) => a.name).join(", ")}`,
                attachments: (attachments || []).map((a) => ({
                    name: a.name,
                    mime: a.mime,
                })),
                timestamp: new Date().toISOString(),
            };

            setMessages((prev) => [...prev, userMsg]);
            setJarvisState("thinking");
            setNotice("Procesando con JARVIS…");

            try {
                const liveFarm = normalMode
                    ? null
                    : farmContext || (await refreshFarmContext());
                const history = messages
                    .filter((m) => m.id !== "jarvis-welcome")
                    .slice(-14)
                    .map((m) => ({ role: m.role, text: m.text }));

                const res = await jarvisBridge.chat({
                    message: text,
                    history,
                    farmContext: liveFarm,
                    attachments,
                    tts: false,
                    voice,
                    fishModelId,
                    jarvisMode: normalMode ? "normal" : "avicola",
                });

                const farmActionResults = await executeFarmActions(
                    res.farm_actions,
                );
                const generatedImages = applyUiEffects(res.ui_effects);

                const assistantMsg = {
                    id: `${Date.now()}-a`,
                    role: "assistant",
                    text: res.reply || "Completado, señor.",
                    model: res.model,
                    toolCalls: res.tool_calls || [],
                    farmActionResults,
                    generatedImages,
                    timestamp: new Date().toISOString(),
                };

                setMessages((prev) => [...prev, assistantMsg]);
                setNotice("");

                const onSpeechDone = () => {
                    if (liveModeRef.current) {
                        window.setTimeout(() => {
                            if (liveModeRef.current) {
                                startListening();
                            }
                        }, 350);
                    }
                };

                if (ttsEnabled && assistantMsg.text) {
                    speechTokenRef.current += 1;
                    const token = speechTokenRef.current;
                    stopCurrentPlayback();
                    setJarvisState("idle");
                    jarvisBridge
                        .tts(assistantMsg.text, voice, fishModelId)
                        .then((ttsRes) =>
                            playBase64Audio(
                                ttsRes?.audio_b64,
                                ttsRes?.audio_mime,
                                assistantMsg.text,
                                onSpeechDone,
                                token,
                            ),
                        )
                        .catch(() =>
                            speakWithBrowserFallback(
                                assistantMsg.text,
                                onSpeechDone,
                                token,
                            ),
                        );
                } else {
                    setJarvisState("idle");
                    onSpeechDone();
                }
            } catch (err) {
                setJarvisState("idle");
                const errText = err?.message || "No se pudo conectar con JARVIS.";
                setNotice(errText);
                setMessages((prev) => [
                    ...prev,
                    {
                        id: `${Date.now()}-err`,
                        role: "assistant",
                        text: `Señor, el puente local de JARVIS no respondió (${errText}). Verifique que 'Iniciar_JARVIS_Web.bat' esté activo en el puerto 8766.`,
                        toolCalls: [],
                        farmActionResults: [],
                        generatedImages: [],
                        timestamp: new Date().toISOString(),
                    },
                ]);
            }
        },
        [
            applyUiEffects,
            executeFarmActions,
            farmContext,
            fishModelId,
            messages,
            normalMode,
            playBase64Audio,
            refreshFarmContext,
            startListening,
            stopAllAudio,
            ttsEnabled,
            voice,
        ],
    );

    sendMessageRef.current = sendMessage;

    const toggleLiveMode = useCallback(() => {
        if (liveModeRef.current) {
            stopAllAudio();
            setNotice("Modo Vivo desactivado.");
        } else {
            setLiveMode(true);
            startListening();
        }
    }, [startListening, stopAllAudio]);

    const runToolDirect = useCallback(
        async (name, parameters = {}) => {
            setJarvisState("thinking");
            try {
                const liveFarm = farmContext || (await refreshFarmContext());
                const res = await jarvisBridge.executeTool(
                    name,
                    parameters,
                    liveFarm,
                );
                const farmActionResults = await executeFarmActions(
                    res.farm_actions,
                );
                const generatedImages = applyUiEffects(res.ui_effects);
                setMessages((prev) => [
                    ...prev,
                    {
                        id: `${Date.now()}-tool`,
                        role: "assistant",
                        text: `Herramienta \`${name}\` ejecutada (${res.duration_ms} ms): ${res.result}`,
                        toolCalls: [
                            {
                                name,
                                args: parameters,
                                result: res.result,
                                duration_ms: res.duration_ms,
                            },
                        ],
                        farmActionResults,
                        generatedImages,
                        timestamp: new Date().toISOString(),
                    },
                ]);
                setJarvisState("idle");
                return res;
            } catch (err) {
                setJarvisState("idle");
                throw err;
            }
        },
        [applyUiEffects, executeFarmActions, farmContext, refreshFarmContext],
    );

    const testVoice = useCallback(
        async (customVoice, customFishModel) => {
            const v = customVoice || voice;
            const m = customFishModel || fishModelId;
            const voiceInfo = voicesList.find((item) => item.id === v);
            const sample = `A su servicio, señor. Voz ${voiceInfo?.id || v} activada y operando en Gestión Avícola.`;
            speechTokenRef.current += 1;
            const token = speechTokenRef.current;
            stopCurrentPlayback();
            setJarvisState("thinking");
            setNotice(`Sintetizando muestra con voz ${v}…`);
            try {
                const res = await jarvisBridge.tts(sample, v, m);
                if (token !== speechTokenRef.current) return;
                setNotice("");
                await playBase64Audio(
                    res.audio_b64,
                    res.audio_mime,
                    sample,
                    undefined,
                    token,
                );
            } catch (err) {
                if (token !== speechTokenRef.current) return;
                setNotice(err?.message || "Usando voz del navegador.");
                speakWithBrowserFallback(sample, undefined, token);
            }
        },
        [
            fishModelId,
            playBase64Audio,
            speakWithBrowserFallback,
            stopCurrentPlayback,
            voice,
            voicesList,
        ],
    );

    const cloneFishVoice = useCallback(
        async (file, title, transcript = "") => {
            setJarvisState("thinking");
            setNotice("Clonando voz en Fish Audio…");
            try {
                const res = await jarvisBridge.cloneVoice(file, title, transcript);
                if (Array.isArray(res?.fish_models)) {
                    setFishModelsList(res.fish_models);
                }
                setVoiceState("fish_audio");
                setFishModelIdState(res.model_id);
                try {
                    localStorage.setItem(STORAGE_VOICE_KEY, "fish_audio");
                    localStorage.setItem(STORAGE_FISH_MODEL_KEY, res.model_id);
                } catch {
                    // ignore
                }
                setNotice(`Voz '${res.label}' clonada y activada.`);
                setJarvisState("idle");
                return res;
            } catch (err) {
                setJarvisState("idle");
                setNotice(err?.message || "Error clonando la voz.");
                throw err;
            }
        },
        [],
    );

    const setNormalMode = useCallback(
        (enabled) => {
            const next = Boolean(enabled);
            setNormalModeState(next);
            try {
                localStorage.setItem(STORAGE_MODE_KEY, String(next));
                if (next) {
                    if (fishModelId !== DR_DOOM_FISH_MODEL_ID) {
                        localStorage.setItem(
                            STORAGE_AVICOLA_VOICE_BACKUP_KEY,
                            JSON.stringify({ voice, fishModelId }),
                        );
                    }
                    setVoice("fish_audio", DR_DOOM_FISH_MODEL_ID);
                } else {
                    const rawBackup = localStorage.getItem(
                        STORAGE_AVICOLA_VOICE_BACKUP_KEY,
                    );
                    if (rawBackup) {
                        const parsed = JSON.parse(rawBackup);
                        setVoice(
                            parsed?.voice || "fish_audio",
                            parsed?.fishModelId || "25f7a79693254c1a81173e7d6071af1a",
                        );
                    }
                }
            } catch {
                if (next) {
                    setVoice("fish_audio", DR_DOOM_FISH_MODEL_ID);
                }
            }
            setNotice(
                next
                    ? "Modo JARVIS normal activado (voz e imagen Dr. Doom + búsqueda web)."
                    : "Modo JARVIS avícola activado.",
            );
            setMessages((prev) =>
                prev.length === 1 && prev[0]?.id === "jarvis-welcome"
                    ? [
                          {
                              ...WELCOME_MESSAGE,
                              text: next
                                  ? "Modo JARVIS normal activo con la voz de Dr. Doom. Pregúntame sobre cualquier tema; buscaré información actualizada en internet."
                                  : WELCOME_MESSAGE.text,
                              timestamp: new Date().toISOString(),
                          },
                      ]
                    : prev,
            );
        },
        [fishModelId, setVoice, voice],
    );

    const toggleNormalMode = useCallback(() => {
        setNormalMode(!normalMode);
    }, [normalMode, setNormalMode]);

    const clearMessages = useCallback(() => {
        setMessages([
            {
                ...WELCOME_MESSAGE,
                text: normalMode
                    ? "Modo JARVIS normal activo. Pregúntame sobre cualquier tema; buscaré información actualizada en internet."
                    : WELCOME_MESSAGE.text,
                timestamp: new Date().toISOString(),
            },
        ]);
        setNotice("Conversación reiniciada.");
    }, [normalMode]);

    const value = useMemo(
        () => ({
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
            setNormalMode,
            toggleNormalMode,
            testVoice,
            cloneFishVoice,
            liveMode,
            toggleLiveMode,
            widgetOpen,
            setWidgetOpen,
            jarvisState,
            setJarvisState,
            audioLevel,
            messages,
            clearMessages,
            notice,
            setNotice,
            farmContext,
            refreshFarmContext,
            bridgeStatus,
            refreshBridgeHealth,
            hologram,
            setHologram,
            sendMessage,
            startListening,
            stopAllAudio,
            runToolDirect,
            speakText: (txt) => speakWithBrowserFallback(txt),
        }),
        [
            audioLevel,
            bridgeStatus,
            clearMessages,
            cloneFishVoice,
            farmContext,
            fishModelId,
            fishModelsList,
            hologram,
            jarvisState,
            liveMode,
            messages,
            normalMode,
            notice,
            refreshBridgeHealth,
            refreshFarmContext,
            runToolDirect,
            sendMessage,
            setFishModelId,
            setNormalMode,
            setTheme,
            setTtsEnabled,
            setVoice,
            speakWithBrowserFallback,
            startListening,
            stopAllAudio,
            testVoice,
            theme,
            toggleLiveMode,
            toggleNormalMode,
            ttsEnabled,
            voice,
            voicesList,
            widgetOpen,
        ],
    );

    return (
        <JarvisContext.Provider value={value}>
            {children}
        </JarvisContext.Provider>
    );
}
