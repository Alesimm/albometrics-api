// definicion de las 9 tablas del sistema (idempotente con IF NOT EXISTS).
// novedades v2: control de sesion y bloqueo en usuarios, dueño de cada ticket (userId)
// columnas externalId / fotoUrl para vincular datos reales de colo-colo, y las tablas external_cache
// (ultimo snapshot valido de cada recurso externo) y api_quota (contador diario de peticiones por fuente).
// nota: no dependemos de ON DELETE CASCADE porque en turso remoto cada peticion es una conexion nueva;
// los borrados relacionados se hacen explicitos en los repositorios.

export const SENTENCIAS_ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS usuarios (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    correo TEXT NOT NULL UNIQUE,
    passwordHash TEXT NOT NULL,
    rol TEXT NOT NULL CHECK (rol IN ('ADMIN', 'CUERPO_TECNICO', 'ANALISTA_LECTURA')),
    cargo TEXT NOT NULL,
    tokenVersion INTEGER NOT NULL DEFAULT 0,
    intentosFallidos INTEGER NOT NULL DEFAULT 0,
    bloqueadoHasta TEXT,
    creadoEn TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS jugadores (
    id TEXT PRIMARY KEY,
    externalId TEXT UNIQUE,
    nombre TEXT NOT NULL,
    dorsal INTEGER NOT NULL,
    posicion TEXT NOT NULL,
    edad INTEGER NOT NULL,
    altura TEXT NOT NULL,
    pie TEXT NOT NULL,
    rol TEXT NOT NULL,
    estado TEXT NOT NULL,
    partidos INTEGER NOT NULL DEFAULT 0,
    fotoUrl TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS directrices (
    id TEXT PRIMARY KEY,
    jugadorId TEXT NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
    jugadorNombre TEXT NOT NULL,
    area TEXT NOT NULL,
    prioridad TEXT NOT NULL,
    calificacion REAL NOT NULL,
    indicacion TEXT NOT NULL,
    fecha TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS partidos (
    id TEXT PRIMARY KEY,
    externalId TEXT UNIQUE,
    tipo TEXT NOT NULL CHECK (tipo IN ('proximo', 'anterior')),
    rival TEXT NOT NULL,
    siglaRival TEXT NOT NULL,
    rivalEscudo TEXT,
    rivalEscudoColor TEXT,
    condicion TEXT NOT NULL,
    torneo TEXT NOT NULL,
    fecha TEXT NOT NULL,
    hora TEXT NOT NULL,
    estadio TEXT NOT NULL,
    ciudad TEXT,
    estado TEXT,
    arbitro TEXT,
    jornada TEXT,
    clima TEXT,
    relevancia TEXT,
    golesColoColo INTEGER,
    golesRival INTEGER,
    resultado TEXT,
    goleadoresJson TEXT,
    goleadoresRivalJson TEXT,
    estadisticasJson TEXT,
    resumen TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS formaciones (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    esOficial INTEGER NOT NULL DEFAULT 0,
    alturaBloque INTEGER NOT NULL DEFAULT 60,
    anchuraEquipo INTEGER NOT NULL DEFAULT 60,
    intensidadPresion INTEGER NOT NULL DEFAULT 65,
    ritmoPosesion INTEGER NOT NULL DEFAULT 55,
    titularesJson TEXT NOT NULL,
    suplentesJson TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS registros_medicos (
    id TEXT PRIMARY KEY,
    jugadorId TEXT NOT NULL,
    jugadorNombre TEXT NOT NULL,
    dorsal INTEGER NOT NULL,
    posicion TEXT NOT NULL,
    tipoLesion TEXT NOT NULL,
    diagnostico TEXT NOT NULL,
    gravedad TEXT NOT NULL,
    fechaIngreso TEXT NOT NULL,
    diasRecuperacion INTEGER NOT NULL,
    diasRestantes INTEGER NOT NULL,
    fase TEXT NOT NULL,
    estado TEXT NOT NULL,
    medicoTratante TEXT NOT NULL,
    observaciones TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS tickets_soporte (
    id TEXT PRIMARY KEY,
    userId TEXT REFERENCES usuarios(id) ON DELETE SET NULL,
    nombreSolicitante TEXT NOT NULL,
    email TEXT NOT NULL,
    departamento TEXT NOT NULL,
    categoria TEXT NOT NULL,
    prioridad TEXT NOT NULL,
    asunto TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    fecha TEXT NOT NULL,
    estado TEXT NOT NULL,
    respuestaTecnica TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS external_cache (
    clave TEXT PRIMARY KEY,
    fuente TEXT NOT NULL,
    datosJson TEXT NOT NULL,
    actualizadoEn TEXT NOT NULL,
    expiraEn TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS api_quota (
    fuente TEXT NOT NULL,
    dia TEXT NOT NULL,
    usadas INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (fuente, dia)
  )`,

  "CREATE INDEX IF NOT EXISTS idx_directrices_jugador ON directrices(jugadorId)",
  "CREATE INDEX IF NOT EXISTS idx_medico_jugador ON registros_medicos(jugadorId)",
  "CREATE INDEX IF NOT EXISTS idx_tickets_usuario ON tickets_soporte(userId)",
];
