import AppNavigation from "./AppNavigation.jsx";

export default function PendingModulePage({ title, description }) {
    return (
        <>
            <AppNavigation />
            <main className="mx-auto my-6 max-w-5xl">
                <h1 className="text-2xl">{title}</h1>
                <p className="my-3">{description}</p>
                <p className="border p-3">
                    Esta pantalla está preparada, pero todavía no hay un
                    endpoint disponible para consultar o guardar estos datos.
                </p>
            </main>
        </>
    );
}
