import { Link } from "react-router-dom";
import PageLayout, {
    primaryButtonClassName,
} from "../components/PageLayout.jsx";
import { useSession } from "../context/SessionContext.jsx";

export default function NotFoundPage() {
    const { user } = useSession();
    const home = user ? "/dashboard" : "/login";

    return (
        <PageLayout
            eyebrow="Error 404"
            title="No encontramos esta página"
            description="La dirección puede haber cambiado o no estar disponible."
        >
            <Link to={home} className={primaryButtonClassName}>
                Volver al inicio
            </Link>
        </PageLayout>
    );
}
