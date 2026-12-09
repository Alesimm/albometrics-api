# Reglas de Proyecto — AlboMetrics Backend (Claude Code)

## Contexto y Proposito
- Proyecto personal: backend RESTful de la plataforma deportiva **AlboMetrics (Colo-Colo)**.
- Conecta el frontend React (`c:\albometrics-web`) con una API REST sobre libSQL/SQLite (Turso en produccion), autenticacion JWT con tokenVersion y control de acceso por roles (RBAC).
- Herramientas y stack: Node.js 22+ (ES Modules), Express 5, `@libsql/client`, Zod 4, `helmet`, `cors` (lista blanca), `express-rate-limit`, `jsonwebtoken` + `bcryptjs` (async). Sin Swagger en runtime: los endpoints se documentan en `README.md`.
- Fuentes externas ($0, sin api key): ESPN y Google News RSS. Toda salida a internet pasa por `src/external/solicitud.js` (circuit breaker + cuota diaria al 80%) y `src/external/cacheExterno.js` (cache en BD con stale-while-revalidate y respaldo). En pruebas la red se simula con `mock.method(clienteHttp, "obtener")`.
- Comandos: `npm start` | `npm run dev` | `npm run seed` | `npm test` (`node --test` unitarias + integracion) | `npm run test:unit` | `npm run test:integration` | `node --check <archivo>`

## Arquitectura y Roles (RBAC)
- Capas: `src/config/`, `src/database/`, `src/external/`, `src/middlewares/`, `src/validators/`, `src/repositories/`, `src/services/`, `src/controllers/`, `src/routes/`, `src/app.js`, `src/index.js`.
- Roles base: `ADMIN` (acceso total CRUD), `CUERPO_TECNICO` (lectura + directrices, formaciones, medico), `ANALISTA_LECTURA` (lectura plantel/formaciones/partidos + crear soporte; 403 en medico).

## Lineamientos
- Proyecto 100% personal, sin restricciones academicas; abierto a nuevas rutas, mejoras de arquitectura, migracion de BD o nuevas funcionalidades.
- comentarios de codigo: español simple y claro.
- filosofia de desarrollo: codigo simple, limpio y mantenible, sin sobreingenieria innecesaria.
- git: nunca ejecutar git commit, git push, git merge ni crear ramas sin autorizacion explicita.
