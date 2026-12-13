import { localDateValue } from "./localDateValue.js";

export default function emptyDailyRecordForm() {
    return {
        fecha: localDateValue(),
        edad_lote_dias: "",
        mortalidad_dia: "0",
        descarte_dia: "0",
        causa_baja_principal: "",
        lote_alimento_id: "",
        alimento_servido_kg: "",
        agua_consumida_lt: "",
        huevos_totales: "0",
        huevos_rotos_sucios: "0",
        estado_cama: "SECA",
        manejo_cortinas: "SEMIABIERTAS",
        signos_observados: "",
        nota_galponero: "",
    };
}
