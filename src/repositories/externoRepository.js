// acceso a datos de las tablas external_cache (snapshots de recursos externos) y api_quota (contador diario).

import { consultarTodos, consultarUno, ejecutar } from "../database/db.js";

export const buscarCache = (clave) => consultarUno("SELECT * FROM external_cache WHERE clave = ?", [clave]);

export const listarCache = () =>
  consultarTodos("SELECT clave, fuente, actualizadoEn, expiraEn FROM external_cache ORDER BY clave ASC");

export const guardarCache = ({ clave, fuente, datosJson, actualizadoEn, expiraEn }) =>
  ejecutar(
    `INSERT INTO external_cache (clave, fuente, datosJson, actualizadoEn, expiraEn) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(clave) DO UPDATE SET
       fuente = excluded.fuente, datosJson = excluded.datosJson,
       actualizadoEn = excluded.actualizadoEn, expiraEn = excluded.expiraEn`,
    [clave, fuente, datosJson, actualizadoEn, expiraEn]
  );

// suma 1 al contador del dia solo si aun no llega al tope (operacion atomica); devuelve 1 si pudo sumar
export const sumarUsoSiHayCupo = (fuente, dia, tope) =>
  ejecutar(
    `INSERT INTO api_quota (fuente, dia, usadas) VALUES (?, ?, 1)
     ON CONFLICT(fuente, dia) DO UPDATE SET usadas = usadas + 1 WHERE usadas < ?`,
    [fuente, dia, tope]
  );

export const listarUsosDelDia = (dia) => consultarTodos("SELECT fuente, usadas FROM api_quota WHERE dia = ?", [dia]);

export const borrarUsosAnterioresA = (dia) => ejecutar("DELETE FROM api_quota WHERE dia < ?", [dia]);
