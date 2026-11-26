import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from './api.js';

const SessionContext = createContext(null);

function useSession() {
  return useContext(SessionContext);
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.currentUser()
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const session = useMemo(() => ({ user, setUser }), [user]);
  if (loading) {
    return <p role="status">Comprobando sesión...</p>;
  }

  return (
    <SessionContext.Provider value={session}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
        <Route path="/dashboard" element={user ? <DashboardPage /> : <Navigate to="/login" replace />} />
        <Route path="/asistente" element={user ? <AssistantPage /> : <Navigate to="/login" replace />} />
        <Route path="/registro-diario" element={user ? <DailyRecordPage /> : <Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
      </Routes>
    </SessionContext.Provider>
  );
}

function LoginPage() {
  const { setUser } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setSubmitting(true);
    try {
      const result = await api.login(form.get('email'), form.get('password'));
      setUser(result.user);
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main>
      <h1>Gestión Avícola</h1>
      <h2>Iniciar sesión</h2>
      <form onSubmit={handleSubmit}>
        <label>
          Correo
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Contraseña
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button disabled={submitting}>{submitting ? 'Ingresando...' : 'Ingresar'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

function AppNavigation() {
  const { user, setUser } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  async function handleLogout() {
    setError('');
    try {
      await api.logout();
      setUser(null);
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <header>
      <nav aria-label="Navegación principal">
        <Link to="/dashboard">Dashboard</Link>{' | '}
        <Link to="/registro-diario">Ingresar datos</Link>{' | '}
        <Link to="/asistente">Asistente</Link>
        <span> | {user.nombre} ({user.rol}) | </span>
        <button type="button" onClick={handleLogout}>Cerrar sesión</button>
      </nav>
      {error && <p role="alert">{error}</p>}
    </header>
  );
}

function localDateValue() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function DailyRecordPage() {
  const { user } = useSession();
  const [lots, setLots] = useState([]);
  const [lotId, setLotId] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    fecha: localDateValue(),
    edad_lote_dias: '',
    mortalidad_dia: '0',
    descarte_dia: '0',
    causa_baja_principal: '',
    lote_alimento_id: '',
    alimento_servido_kg: '',
    agua_consumida_lt: '',
    huevos_totales: '0',
    huevos_rotos_sucios: '0',
    estado_cama: 'SECA',
    manejo_cortinas: 'SEMIABIERTAS',
    signos_observados: '',
    nota_galponero: '',
  });

  useEffect(() => {
    let active = true;
    api.lots(user.finca_id)
      .then(({ data }) => {
        if (active) {
          setLots(data.filter((lot) => lot.estado === 'ACTIVO'));
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [user.finca_id]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    const record = {
      ...form,
      edad_lote_dias: Number(form.edad_lote_dias),
      mortalidad_dia: Number(form.mortalidad_dia),
      descarte_dia: Number(form.descarte_dia),
      alimento_servido_kg: Number(form.alimento_servido_kg),
      agua_consumida_lt: form.agua_consumida_lt === '' ? null : Number(form.agua_consumida_lt),
      huevos_totales: Number(form.huevos_totales),
      huevos_rotos_sucios: Number(form.huevos_rotos_sucios),
      causa_baja_principal: form.causa_baja_principal.trim() || null,
      lote_alimento_id: form.lote_alimento_id.trim() || null,
      signos_observados: form.signos_observados.trim() || null,
      nota_galponero: form.nota_galponero.trim() || null,
    };

    try {
      const result = await api.createDailyRecord(user.finca_id, Number(lotId), record);
      setSuccess(result.message);
      setForm((current) => ({
        ...current,
        fecha: localDateValue(),
        edad_lote_dias: '',
        mortalidad_dia: '0',
        descarte_dia: '0',
        causa_baja_principal: '',
        lote_alimento_id: '',
        alimento_servido_kg: '',
        agua_consumida_lt: '',
        huevos_totales: '0',
        huevos_rotos_sucios: '0',
        estado_cama: 'SECA',
        manejo_cortinas: 'SEMIABIERTAS',
        signos_observados: '',
        nota_galponero: '',
      }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <AppNavigation />
      <main>
        <h1>Ingresar datos manualmente</h1>
        <p>Registro diario de manejo y producción del lote. La población se actualizará al guardar.</p>
        {loading && <p role="status">Cargando lotes...</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && lots.length === 0 && !error && <p>No hay lotes activos disponibles para registrar.</p>}
        {!loading && lots.length > 0 && (
          <form onSubmit={handleSubmit}>
            <label>
              Lote activo
              <select value={lotId} onChange={(event) => setLotId(event.target.value)} required>
                <option value="">Selecciona un lote</option>
                {lots.map((lot) => (
                  <option key={`${lot.finca_id}-${lot.lote_id}`} value={lot.lote_id}>
                    Lote {lot.lote_id} (galpón {lot.galpon_id}, población {lot.poblacion_actual})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Fecha
              <input name="fecha" type="date" value={form.fecha} onChange={updateField} required />
            </label>
            <label>
              Edad del lote (días)
              <input name="edad_lote_dias" type="number" min="0" step="1" value={form.edad_lote_dias} onChange={updateField} required />
            </label>

            <fieldset>
              <legend>Bajas</legend>
              <label>
                Mortalidad del día
                <input name="mortalidad_dia" type="number" min="0" step="1" value={form.mortalidad_dia} onChange={updateField} />
              </label>
              <label>
                Descartes del día
                <input name="descarte_dia" type="number" min="0" step="1" value={form.descarte_dia} onChange={updateField} />
              </label>
              <label>
                Causa principal de baja
                <input name="causa_baja_principal" maxLength="80" value={form.causa_baja_principal} onChange={updateField} />
              </label>
            </fieldset>

            <fieldset>
              <legend>Consumos y producción</legend>
              <label>
                Alimento servido (kg)
                <input name="alimento_servido_kg" type="number" min="0" step="0.01" value={form.alimento_servido_kg} onChange={updateField} required />
              </label>
              <label>
                Lote de alimento (opcional)
                <input name="lote_alimento_id" maxLength="30" value={form.lote_alimento_id} onChange={updateField} />
              </label>
              <label>
                Agua consumida (litros)
                <input name="agua_consumida_lt" type="number" min="0" step="0.01" value={form.agua_consumida_lt} onChange={updateField} />
              </label>
              <label>
                Huevos totales
                <input name="huevos_totales" type="number" min="0" step="1" value={form.huevos_totales} onChange={updateField} />
              </label>
              <label>
                Huevos rotos o sucios
                <input name="huevos_rotos_sucios" type="number" min="0" step="1" value={form.huevos_rotos_sucios} onChange={updateField} />
              </label>
            </fieldset>

            <fieldset>
              <legend>Manejo y observaciones</legend>
              <label>
                Estado de cama
                <select name="estado_cama" value={form.estado_cama} onChange={updateField}>
                  <option value="SECA">Seca</option>
                  <option value="HUMEDA">Húmeda</option>
                  <option value="APELMAZADA">Apelmazada</option>
                </select>
              </label>
              <label>
                Manejo de cortinas
                <select name="manejo_cortinas" value={form.manejo_cortinas} onChange={updateField}>
                  <option value="ABIERTAS">Abiertas</option>
                  <option value="SEMIABIERTAS">Semiabiertas</option>
                  <option value="CERRADAS">Cerradas</option>
                </select>
              </label>
              <label>
                Signos observados
                <input name="signos_observados" maxLength="150" value={form.signos_observados} onChange={updateField} />
              </label>
              <label>
                Nota del galponero
                <textarea name="nota_galponero" rows="4" value={form.nota_galponero} onChange={updateField} />
              </label>
            </fieldset>

            <button type="submit" disabled={submitting || !lotId}>
              {submitting ? 'Guardando...' : 'Guardar registro diario'}
            </button>
          </form>
        )}
        {success && <p role="status">{success}</p>}
      </main>
    </>
  );
}

function DashboardPage() {
  const { user } = useSession();
  const [finca, setFinca] = useState(null);
  const [lots, setLots] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const fincaResult = await api.finca();
        const fincaData = fincaResult.data;
        const lotsResult = await api.lots(fincaData.finca_id);
        if (active) {
          setFinca(fincaData);
          setLots(lotsResult.data);
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => { active = false; };
  }, []);

  const activeLots = lots.filter((lot) => lot.estado === 'ACTIVO');
  const currentPopulation = activeLots.reduce((total, lot) => total + Number(lot.poblacion_actual), 0);

  return (
    <>
      <AppNavigation />
      <main>
        <h1>Dashboard</h1>
        <p>Finca: {finca?.nombre ?? 'Cargando...'}</p>
        {loading && <p role="status">Cargando datos de la finca...</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && (
          <>
            <section aria-label="Resumen de rendimiento">
              <h2>Rendimiento de la finca</h2>
              <p>Lotes activos: {activeLots.length}</p>
              <p>Población actual en lotes activos: {currentPopulation}</p>
              <p>Las métricas de mortalidad, consumo y pesajes aparecerán cuando estén disponibles sus endpoints.</p>
            </section>

            <section aria-label="Lotes de la finca">
              <h2>Lotes</h2>
              {lots.length === 0 ? <p>No hay lotes registrados.</p> : (
                <ul>
                  {lots.map((lot) => (
                    <li key={`${lot.finca_id}-${lot.lote_id}`}>
                      Lote {lot.lote_id} — {lot.estado} — población {lot.poblacion_actual}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        <section aria-label="Recomendaciones de Gemini">
          <h2>Recomendaciones de Gemini</h2>
          <p>La integración de recomendaciones aún no está conectada a la API.</p>
        </section>

        <p>Sesión de {user.nombre} — {user.rol}</p>
      </main>
    </>
  );
}

function AssistantPage() {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('El asistente de Gemini todavía no está conectado. Puedes probar la transcripción por voz; el texto no se enviará ni guardará.');
  const [listening, setListening] = useState(false);

  function startVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setNotice('Este navegador no ofrece reconocimiento de voz. Puedes escribir tu mensaje.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'es';
    recognition.interimResults = false;
    recognition.onstart = () => {
      setListening(true);
      setNotice('Escuchando…');
    };
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setText((current) => `${current}${current ? ' ' : ''}${transcript}`);
      setNotice('Transcripción añadida al campo. Revísala antes de enviar.');
    };
    recognition.onerror = () => setNotice('No se pudo completar la transcripción. Intenta de nuevo o escribe el mensaje.');
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  function handleSubmit(event) {
    event.preventDefault();
    const message = text.trim();
    if (!message) return;

    setMessages((current) => [...current, { id: crypto.randomUUID(), text: message }]);
    setText('');
    setNotice('Mensaje conservado solo en esta pantalla. No se envió porque falta conectar el endpoint de Gemini.');
  }

  return (
    <>
      <AppNavigation />
      <main>
        <h1>Asistente de la finca</h1>
        <p>Escribe o dicta una pregunta. Antes de guardar cualquier dato dictado, el asistente deberá pedir confirmación.</p>
        <section aria-label="Conversación">
          {messages.length === 0 ? <p>La conversación aparecerá aquí.</p> : (
            <ol>
              {messages.map((message) => <li key={message.id}><strong>Tú:</strong> {message.text}</li>)}
            </ol>
          )}
        </section>
        <form onSubmit={handleSubmit}>
          <label htmlFor="assistant-message">Mensaje</label>
          <textarea
            id="assistant-message"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={4}
          />
          <button type="button" onClick={startVoiceInput} disabled={listening}>
            {listening ? 'Escuchando…' : 'Hablar'}
          </button>
          <button type="submit" disabled={!text.trim()}>Añadir mensaje</button>
        </form>
        <p role="status">{notice}</p>
      </main>
    </>
  );
}

export default App;
