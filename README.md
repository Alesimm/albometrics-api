# AlboMetrics API

[![CI](https://github.com/Alesimm/albometrics-api/actions/workflows/ci.yml/badge.svg)](https://github.com/Alesimm/albometrics-api/actions/workflows/ci.yml)

Backend REST de **AlboMetrics**, plataforma de gestión táctica, clínica y analítica deportiva enfocada en **Colo-Colo**.
Frontend: [`Alesimm/albometrics-web`](https://github.com/Alesimm/albometrics-web).

## Stack

| Capa | Tecnología |
|---|---|
| Runtime | Node.js 22+ (ES Modules) |
| HTTP | Express 5 (errores async nativos) |
| Base de datos | libSQL / SQLite con `@libsql/client` (Turso en producción, archivo local en desarrollo, `:memory:` en pruebas) |
| Validación | Zod 4 (entorno y todas las entradas HTTP) |
| Seguridad | JWT (HS256, 2 h) + `tokenVersion`, `bcryptjs` asíncrono, `helmet`, CORS por lista blanca, `express-rate-limit`, bloqueo progresivo de cuentas |
| Datos reales | ESPN (plantel, fixture, resultados, tabla) y Google News RSS (noticias), sin API key, con caché persistente, tope de cuota y circuit breaker |
| Pruebas | `node:test` (unitarias + integración HTTP con red simulada) |

## Arquitectura

```
src/
├── config/env.js        # variables de entorno validadas con zod (falla al arrancar si falta algo crítico)
├── config/fuentesExternas.js  # límites diarios, ttl y urls de las fuentes externas
├── database/            # cliente libsql, esquema de tablas, datos base, respaldo y seed
├── external/            # solicitud (única salida a internet), cuota, circuito, caché, espn y noticias
├── middlewares/         # auth (jwt + rbac), validar (zod), limitadores, errores
├── validators/          # esquemas zod por módulo
├── repositories/        # sql puro por tabla
├── services/            # reglas de negocio
├── controllers/         # http <-> servicios
├── routes/              # rutas por módulo + router /api
├── app.js               # crearApp(): helmet -> cors -> rate limit -> json -> rutas -> errores
└── index.js             # arranque
```

Flujo de una petición: `route → validar (zod) → verificarToken / autorizarRoles → controller → service → repository → libSQL`.

## Datos reales del club (modelo híbrido, costo $0)

Las fuentes externas aportan los **datos objetivos** de Colo-Colo; la **gestión propia** (directrices, formaciones, fichas médicas, soporte, roles) vive solo en la base de AlboMetrics y nunca se pisa.

| Dato | Fuente | TTL |
|---|---|---|
| Plantel (dorsal, posición, edad, altura, partidos) | ESPN `chi.1` | 24 h |
| Resultados y fixture (Campeonato Nacional, Copa Chile, Libertadores, Sudamericana) | ESPN | 6 h |
| Tabla de posiciones | ESPN | 6 h |
| Noticias | Google News RSS | 2 h |

```
petición → caché en BD (external_cache)
            ├─ vigente  → responde sin salir a internet
            ├─ vencida  → responde el último snapshot y revalida en segundo plano
            └─ vacía    → circuit breaker → cuota diaria (api_quota, tope 80 %) → fuente
                                   └─ si algo falla → último snapshot o respaldo (nunca un 500)
```

- **Proxy exclusivo:** el frontend nunca habla con las fuentes; todo sale por `src/external/solicitud.js`.
- **Cuota:** cada fuente tiene un límite diario propio y solo se usa hasta el 80 % (`ESPN` 160/día, `Google News` 40/día). El contador es atómico y persiste en la base.
- **Circuit breaker:** tras 3 fallos seguidos la fuente descansa 10 minutos.
- **Sincronización:** al arrancar (`SYNC_EXTERNO=on`) y a pedido de un `ADMIN`. Vincula jugadores y partidos por `externalId` (los del seed se emparejan por nombre o dorsal + apellido), crea los que faltan y retira los partidos de ejemplo. Los jugadores locales que la fuente no reconoce no se tocan: la respuesta los lista en `sinVinculo` para que el `ADMIN` decida.

## Seguridad

- **Sin contraseñas en el código.** La única cuenta inicial es un `ADMIN` creado desde `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. Las demás cuentas solo las crea un `ADMIN` (no hay registro público).
- **Política de contraseñas:** 12 a 72 caracteres, con letras y números.
- **Sesiones revocables:** cada JWT lleva la `tokenVersion` del usuario; cerrar sesión global (`POST /auth/logout`) o cambiar la contraseña invalida todos los tokens anteriores.
- **Fuerza bruta:** rate limit por IP en `/auth/login` (solo cuentan los fallos) + bloqueo progresivo por cuenta desde el 5.º intento fallido (15, 30, 60 min… máx. 24 h).
- **Privacidad en soporte:** solo `ADMIN` ve todos los tickets; el resto de las cuentas ve únicamente los suyos.
- **Arranque seguro:** en producción (o con base de datos remota) el servidor no arranca sin `JWT_SECRET` (≥ 32 caracteres) y `FRONTEND_URL`.
- Headers `helmet` con CSP `default-src 'none'`, body JSON limitado a 100 kb y errores sin detalles internos.

## Roles (RBAC)

| Módulo | `ADMIN` | `CUERPO_TECNICO` | `ANALISTA_LECTURA` |
|---|---|---|---|
| Plantel | CRUD | Lectura | Lectura |
| Directrices | Crear / editar / borrar | Crear / editar / borrar | Lectura |
| Formaciones | CRUD | Crear / editar | Lectura |
| Centro médico | CRUD | Crear / editar / alta | Sin acceso (403) |
| Calendario | CRUD | Lectura | Lectura |
| Soporte | Todos los tickets + gestión | Sus tickets | Sus tickets |
| Cuentas | Crear / listar / eliminar | — | — |
| Datos del club | Lectura + sincronizar + estado | Lectura | Lectura |

## Endpoints

Todas las rutas, salvo `health`, `login` y `publico/snapshot`, requieren `Authorization: Bearer <token>`.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servicio y de la base de datos |
| POST | `/api/v1/auth/login` | `{ correo, password }` → `{ token, usuario }` |
| GET | `/api/v1/auth/me` | Valida la sesión y entrega un token renovado |
| POST | `/api/v1/auth/logout` | Cierre de sesión global (invalida todos los tokens) |
| PUT | `/api/v1/auth/password` | `{ passwordActual, passwordNueva }` |
| GET · POST | `/api/v1/usuarios` | Listar / crear cuentas (solo `ADMIN`) |
| DELETE | `/api/v1/usuarios/:id` | Eliminar una cuenta (solo `ADMIN`, nunca la propia) |
| GET · POST | `/api/v1/jugadores` | Plantel |
| GET · PUT · DELETE | `/api/v1/jugadores/:id` | Jugador puntual |
| GET · POST | `/api/v1/jugadores/:id/directrices` | Directrices tácticas del jugador |
| PUT · DELETE | `/api/v1/directrices/:id` | Editar / borrar directriz |
| GET | `/api/v2/jugadores` | Plantel con directrices anidadas y promedio |
| GET · POST | `/api/v1/formaciones` | Pizarra táctica |
| PUT · DELETE | `/api/v1/formaciones/:id` | Ajustes, titulares y suplentes |
| GET · POST | `/api/v1/medico` | Fichas clínicas |
| PUT · DELETE | `/api/v1/medico/:id` | Editar / borrar ficha |
| PATCH | `/api/v1/medico/:id/alta` | Alta médica (sincroniza el estado del jugador) |
| GET · POST | `/api/v1/partidos` | Calendario (`?tipo=proximo\|anterior`) |
| GET · PUT · DELETE | `/api/v1/partidos/:id` | Partido puntual |
| GET · POST | `/api/v1/soporte` | Tickets (`?estado=Abierto\|En Revisión\|Resuelto`) |
| PATCH | `/api/v1/soporte/:id/estado` | Cambiar estado (solo `ADMIN`) |
| DELETE | `/api/v1/soporte/:id` | Eliminar ticket (solo `ADMIN`) |

| GET | `/api/v1/club/tabla` | Tabla de posiciones + `meta` (`fuente`, `origen`: `red` | `cache` | `respaldo`, `actualizadoEn`) |
| GET | `/api/v1/club/noticias` | Últimas noticias de Colo-Colo |
| GET | `/api/v1/club/estado` | Cuota, circuit breaker y caché por fuente (solo `ADMIN`) |
| POST | `/api/v1/club/sincronizar` | Sincroniza plantel y partidos (solo `ADMIN`, máx. 6 por hora) |
| GET | `/api/v1/publico/snapshot` | Sin sesión: tabla, noticias y último / próximo partido para el Modo Demo Visual |

Errores siempre en JSON: `{ ok: false, mensaje, errores?: [{ campo, mensaje }] }` con códigos `400`, `401`, `403`, `404`, `409`, `413`, `429` o `500`.

## Desarrollo local

```bash
npm install
cp .env.example .env      # completa SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD
npm run dev               # http://localhost:3001 (crea albometrics.db y el admin inicial)
```

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor con recarga automática (lee `.env`) |
| `npm start` | Servidor en modo producción (variables desde el entorno) |
| `npm run seed` | Reinicia los datos deportivos de ejemplo (nunca borra cuentas) |
| `npm test` | Todas las pruebas (base `:memory:`, no toca tu base local) |
| `npm run test:unit` / `npm run test:integration` | Por tipo |

## Variables de entorno

Ver [`.env.example`](./.env.example).

| Variable | Obligatoria en producción | Descripción |
|---|---|---|
| `JWT_SECRET` | Sí (≥ 32 caracteres) | Clave de firma de los JWT |
| `FRONTEND_URL` | Sí | Orígenes permitidos por CORS (separados por coma) |
| `DATABASE_URL` | Sí | `libsql://...` (Turso) o `file:albometrics.db` |
| `DATABASE_AUTH_TOKEN` | Con Turso | Token de la base de datos |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Para crear el admin inicial | Solo se usan si la cuenta aún no existe |
| `JWT_EXPIRES_IN` | No (`2h`) | Duración del token |
| `TRUST_PROXY` | No (`1` en producción) | Saltos de proxy de confianza para leer la IP real |
| `SYNC_EXTERNO` | No (`on`) | `off` desactiva la sincronización automática al arrancar |

## Despliegue gratuito (Turso + Render)

1. **Turso:** crea una base (`turso db create albometrics`), copia su URL (`turso db show albometrics --url`) y genera un token (`turso db tokens create albometrics`).
2. **Render:** *New → Blueprint* y elige este repositorio; [`render.yaml`](./render.yaml) crea el servicio gratuito y genera `JWT_SECRET`. Completa en el panel `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `FRONTEND_URL` (la URL de Vercel) y `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.
3. En el primer arranque se crean las tablas, los datos base, el `ADMIN` inicial y se sincronizan plantel y partidos reales.

El plan gratuito de Render duerme tras 15 minutos sin tráfico. No se usa ningún ping 24/7: el frontend muestra el aviso "Despertando servidor…" y el Modo Demo Visual funciona sin backend.
