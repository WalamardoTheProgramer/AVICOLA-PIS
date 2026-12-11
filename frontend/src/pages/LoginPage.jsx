import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { api } from "../api.js";
import { useSession } from "../context/SessionContext.jsx";
import loginImage from "../assets/images/login-screen.webp";
import mascotLogo from "../assets/images/mascota.png";

export default function LoginPage() {
    const { setUser } = useSession();
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [passwordVisible, setPasswordVisible] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setError("");
        setSubmitting(true);
        try {
            const result = await api.login(
                form.get("email"),
                form.get("password"),
            );
            setUser(result.user);
            navigate("/dashboard", { replace: true });
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="min-h-screen bg-white">
            <section className="grid min-h-screen w-full bg-white lg:grid-cols-2">
                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                        duration: 0.42,
                        ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex flex-col px-6 py-8 sm:px-12 lg:px-16"
                >
                    <header className="flex items-center gap-3">
                        <img
                            className="size-12 shrink-0 rounded-xl object-contain"
                            src={mascotLogo}
                            alt=""
                            aria-hidden="true"
                        />
                        <div>
                            <span className="block text-base font-bold leading-tight text-slate-900">
                                Gestión Avícola
                            </span>
                            <span className="text-xs text-slate-500">
                                Control de finca
                            </span>
                        </div>
                    </header>

                    <div className="mx-auto my-auto w-full max-w-md py-12">
                        <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-olive-dark">
                            Portal de finca
                        </p>
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                            Iniciar sesión
                        </h1>
                        <p className="mb-8 mt-3 max-w-sm text-base leading-7 text-slate-600">
                            Accede para registrar la actividad de tu finca y
                            consultar sus indicadores.
                        </p>

                        <form className="grid gap-5" onSubmit={handleSubmit}>
                            <label className="grid gap-2 text-sm font-medium text-slate-700">
                                Correo electrónico
                                <input
                                    className="w-full rounded-lg border border-olive bg-white px-4 py-3 font-normal outline-none transition placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2"
                                    name="email"
                                    type="email"
                                    autoComplete="username"
                                    placeholder="correo@ejemplo.com"
                                    required
                                />
                            </label>
                            <label className="grid gap-2 text-sm font-medium text-slate-700">
                                Contraseña
                                <span className="relative block">
                                    <input
                                        className="w-full rounded-lg border border-olive bg-white px-4 py-3 pr-20 font-normal outline-none transition placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2"
                                        name="password"
                                        type={passwordVisible ? "text" : "password"}
                                        autoComplete="current-password"
                                        placeholder="Ingresa tu contraseña"
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="absolute inset-y-0 right-3 my-auto min-h-9 rounded-md px-2 text-xs font-semibold text-olive-dark underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive"
                                        aria-label={
                                            passwordVisible
                                                ? "Ocultar contraseña"
                                                : "Mostrar contraseña"
                                        }
                                        aria-pressed={passwordVisible}
                                        onClick={() =>
                                            setPasswordVisible((visible) => !visible)
                                        }
                                    >
                                        {passwordVisible ? "Ocultar" : "Mostrar"}
                                    </button>
                                </span>
                            </label>
                            <motion.button
                                className="mt-2 w-full rounded-lg bg-olive px-4 py-3 font-semibold text-slate-900 transition hover:bg-sage focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive disabled:cursor-not-allowed disabled:opacity-60"
                                aria-busy={submitting}
                                disabled={submitting}
                                whileHover={submitting ? undefined : { scale: 1.01 }}
                                whileTap={submitting ? undefined : { scale: 0.98 }}
                                transition={{ duration: 0.16, ease: "easeOut" }}
                            >
                                {submitting ? "Ingresando..." : "Ingresar"}
                            </motion.button>
                        </form>

                        {error && (
                            <motion.p
                                initial={{ opacity: 0, y: 5 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.2, ease: "easeOut" }}
                                className="mt-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                                role="alert"
                            >
                                {error}
                            </motion.p>
                        )}
                    </div>

                    <footer className="text-sm text-slate-500">
                        Acceso seguro para el equipo de tu finca
                    </footer>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.65, delay: 0.08, ease: "easeOut" }}
                    className="relative hidden min-h-80 overflow-hidden bg-slate-900 lg:block"
                >
                    <img
                        className="absolute inset-0 h-full w-full object-cover"
                        src={loginImage}
                        alt="Pollitos agrupados en un galpón avícola"
                    />
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-linear-to-t from-slate-950/75 via-slate-950/10 to-transparent"
                    />
                    <p className="absolute inset-x-10 bottom-10 max-w-md text-2xl font-semibold leading-snug text-white xl:inset-x-14 xl:bottom-14 xl:text-3xl">
                        Cada lote, con su información en un solo lugar.
                    </p>
                </motion.div>
            </section>
        </main>
    );
}
