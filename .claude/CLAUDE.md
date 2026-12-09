# Reglas de Proyecto — AlboMetrics Backend (Claude Code)

## Contexto y Proposito
- Proyecto personal: backend RESTful de la plataforma deportiva **AlboMetrics (Colo-Colo)**.
- Conecta el frontend React (`c:\albometrics-web`) con una API REST sobre base de datos relacional SQLite, autenticacion JWT, control de acceso por roles (RBAC) y documentacion Swagger.
- Herramientas y stack: Node.js (ES Modules), Express, CORS, SQLite (`sql.js` persistido en `cc_analytics.db`), `jsonwebtoken` + `bcryptjs`, y `swagger-ui-express` (`/api-docs`).
- Comandos: `npm start` | `npm run dev` | `npm run seed` | `npm test` (`node --test tests/api.test.js`) | `node --check <archivo>`

## Arquitectura y Roles (RBAC)
- Capas: `src/config/`, `src/database/`, `src/middlewares/`, `src/controllers/`, `src/routes/`, `src/index.js`.
- Roles base: `ADMIN` (acceso total CRUD), `CUERPO_TECNICO` (lectura + directrices, formaciones, medico), `ANALISTA_LECTURA` (lectura plantel/formaciones/partidos + crear soporte; 403 en medico).

## Lineamientos
- Proyecto 100% personal, sin restricciones academicas; abierto a nuevas rutas, mejoras de arquitectura, migracion de BD o nuevas funcionalidades.
- comentarios de codigo: español simple y claro.
- filosofia de desarrollo: codigo simple, limpio y mantenible, sin sobreingenieria innecesaria.
- git: nunca ejecutar git commit, git push, git merge ni crear ramas sin autorizacion explicita.
