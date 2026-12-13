import { Component } from "react";

export default class GlobalErrorBoundary extends Component {
    state = { hasError: false };

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        console.error("La aplicación falló al renderizar una vista.", {
            error,
            errorInfo,
        });
    }

    render() {
        if (this.state.hasError) {
            return (
                <main className="grid min-h-screen place-items-center bg-cream/25 px-4 py-8">
                    <section
                        role="alert"
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
                    >
                        <p className="text-xs font-bold uppercase tracking-[0.16em] text-olive-dark">
                            Gestión Avícola
                        </p>
                        <h1 className="mt-3 text-2xl font-bold text-slate-900">
                            No se pudo mostrar esta vista
                        </h1>
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                            Ocurrió un error inesperado. Recarga la aplicación
                            para intentar continuar.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            <button
                                type="button"
                                onClick={() => window.location.reload()}
                                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-olive-dark px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#455237] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-dark focus-visible:ring-offset-2"
                            >
                                Recargar aplicación
                            </button>
                            <a
                                href="/app/"
                                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2"
                            >
                                Ir al inicio
                            </a>
                        </div>
                    </section>
                </main>
            );
        }

        return this.props.children;
    }
}
