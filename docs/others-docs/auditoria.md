1. Verificación de "Extras" (¿Aportan o estorban?)
   Extra Ubicación ¿Rompe arranque? AuthN/AuthZ
   API Gateway api-gateway/src/main.ts, proxy/register-proxies.ts, common/middleware/_ No; docker compose config -q OK No usa guards (es proxy). Bloquea /internal/ (403), rate-limit 100/min + login 10/min, payload 256 kb, cabeceras. Delega authN/Z a microservicios.
   Módulos/menús/roles ms-users src/modulos, src/menus, src/roles, src/user-roles No (seed-administracion en arranque) Guards globales JwtAuthGuard + RolesGuard; CRUD con @Roles('ADMIN')/('ADMIN','OPERADOR'); GET /menus/mis-roles solo autenticado.
   SSE ms-orders orders.controller.ts:86 No Parcial: @Public() + verificación manual JWT (HS256, issuer, audience, typ=access), sin RolesGuard; acepta ?token=; emite todos los eventos a cualquier autenticado (fuga de metadatos entre inquilinos).
   postgres_fdw + triggers database/orders-init/02-fdw-and-triggers.sql No con valores por defecto. Riesgo: dbname 'user_db'/'product_db' fijos; si cambias _\_DB_NAME, el FDW apunta mal. Triggers SECURITY DEFINER con SET search_path y EXECUTE ... USING (parametrizado). Mapeo FDW con credenciales amplias user_app/product_app.
   Endpoints abiertos sin querer: no. @Public() solo en health, login, /internal/ (protegidos por InternalApiKeyGuard con timingSafeEqual) y SSE (verificado manualmente). El gateway bloquea externamente /internal/.
   Justificación Zero Trust / Defensa en Profundidad:

- Zero Trust: cada servicio revalida JWT (firma/issuer/audience/exp/typ); comunicación interna con x-internal-key; BD revalida usuario/producto/stock vía FDW. Coherente con "never trust, always verify".
- Defensa en profundidad: gateway → JWT → RBAC/ownership/SoD → DTO + forbidNonWhitelisted → transacción + triggers → auditoría.
- Debilidad: el SSE rompe la autorización por recurso (broadcast global y token en URL).
  Veredicto: PARCIAL (arranque OK; SSE y privilegios FDW a corregir).

2. Sección 1 — Modelado STRIDE en Markdown (5 puntos)
   Punto Resultado Evidencia
   Archivo Markdown STRIDE FALTA Solo docs/STRIDE_CWE_LlumiquingaM.pdf y docs/Tarea_P2_Stride_LlumiquingaM.pdf. MATRIZ-CWE-CODIGO-EVIDENCIAS.md es matriz CWE, no STRIDE.
   Alcance, actores, activos, entradas, dependencias, trust boundaries FALTA El PDF describe el sistema y muestra una figura, pero no tiene esas secciones (términos no aparecen).
   Diagramas PARCIAL PDF incluye Figura 1 (arquitectura); no hay DFD de límites de confianza. En Markdown no hay diagramas STRIDE.
   ≥18 amenazas (3 por categoría) FALTA PDF: 12 (2 por categoría). MATRIZ: 13 (12 + anexo CWE-269).
   8 columnas exactas FALTA PDF usa 7 columnas; MATRIZ usa 7 bloques narrativos.
   Veredicto: FALTA.
3. Secciones 2 y 3 — Backend, Integridad y Principios (10 puntos)
   Backend
   Requisito Estado Evidencia
   Campos obligatorios/formatos/límites/positivos/mín. 1 ítem CUMPLE create-order.dto.ts: @ArrayMinSize(1), @ArrayMaxSize(50), @IsUUID('4'), @IsInt @Min(1) @Max(100); main.ts whitelist/forbidNonWhitelisted/forbidUnknownValues.
   Identidad desde JWT CUMPLE orders.service.ts:109 usa user.userId; jwt.strategy.ts sub; userId del body prohibido.
   Verificación producto/precio contra ms-products CUMPLE orders.service.ts:127-154; internal-clients.service.ts.
   Decimal en subtotales/total CUMPLE orders.service.ts:38-41 centavos + toFixed(2); columnas numeric(12,2).
   Base de datos
   Requisito Estado Evidencia
   PK CUMPLE orders.id, order*items.id.
   FK orders↔order_items CUMPLE fk_order_items_order ... ON DELETE CASCADE.
   NOT NULL CUMPLE columnas clave.
   CHECK CUMPLE chk_orders_estado, chk_orders_total >= 0, chk_order_items*\* > 0.
   UNIQUE FALTA No hay ningún UNIQUE (solo PK).
   Una sola transacción CUMPLE orders.service.ts:169-211 (orden + ítems + auditoría).
   BD con mínimo privilegio FALTA POSTGRES_USER (order_app/user_app/product_app) es propietario/superusuario; sin rol app con GRANT mínimos; FDW con credenciales amplias.
   Consistencia entre servicios
   Requisito Estado Evidencia
   Validación de referencias vía HTTP interno CUMPLE internal-clients.service.ts con x-internal-key y timeout 5 s.
   Referencia inválida/servicio caído controlado CUMPLE 404 usuario→403, 404 producto→400, fallo→503; gateway→502.
   precio_unitario histórico CUMPLE Persistido en order_items.precio_unitario.
   Principios
   Principio Estado Evidencia
   Zero Trust CUMPLE JWT por servicio, internal key, bloqueo /internal/, revalidación BD.
   Mínimo Privilegio PARCIAL RBAC/SoD OK; BD superusuario y synchronize: true en users/products.
   Shift Left PARCIAL DTO + zod + lint; tests son plantillas "Hello World".
   Defensa en Profundidad CUMPLE Gateway+JWT+RBAC+DTO+transacción+triggers+auditoría.
   Veredicto: backend/consistencia mayormente CUMPLE; brechas en UNIQUE, mínimo privilegio BD y pruebas.
4. Sección 4 — Entregables y Reproducibilidad (5 puntos)
   Requisito Estado Evidencia
   compose.yaml en raíz FALTA Solo docker-compose.yml.
   Dockerfiles + seeds de 3 servicios coherentes PARCIAL SeMT en los 4; ms-users/ms-products con seed.ts y npm run seed; ms-orders sin seed (usa SQL init). Datos coherentes con README.
   .env fuera de Git + .env.example demo FALTA/PARCIAL .env versionado (git ls-files .env) y ms-users/.env también; sin .gitignore raíz. .env.example sí existe con demo.
   README: 2 integrantes y aportes FALTA No hay sección de autores; git log solo una identidad.
   README: orden desde BD vacía, seeds/pruebas PARCIAL README + GUIA-DEFENSA-Y-PRUEBAS.md §3.3; falta secuencia numerada en README.
   README: ejemplos solicitud/respuesta HTTP PARCIAL Hay SQL y curl en MATRIZ; faltan ejemplos JSON en README.
   Pruebas (1) válida, (2) authZ, (3) datos inválidos CUMPLE (script) scripts/verify-secureshop.sh/.ps1 (201/403/400).
   (4) restricción directa BD PARCIAL database/test-fdw-security.sql manual (23503/23514).
   (5) rollback con estado final BD FALTA Existe compensateReservations/release-stock, pero sin prueba ni evidencia de estado final.
   Veredicto: PARCIAL, con brechas críticas: .env en Git, compose.yaml ausente, integrantes/aportes y rollback.
5. Tabla Resumen de Veredicto
   Criterio / Requisito Estado Archivo / Evidencia Acción exacta requerida
   Extras no rompen arranque CUMPLE docker compose config -q; docker-compose.yml —
   Extras con authN/authZ activa, sin endpoints abiertos PARCIAL Guards globales; orders.controller.ts:86 (SSE) Filtrar SSE por dueño/rol; no ?token= en producción.
   Justificación ZT/Defensa en Profundidad de extras PARCIAL JWT por servicio, internal key, FDW Documentar mapeo extra→control; corregir SSE.
   STRIDE en Markdown FALTA Solo PDFs Crear docs/STRIDE-\*.md.
   Alcance/actores/activos/entradas/dependencias/trust boundaries FALTA PDF sin esas secciones Añadirlas.
   Diagramas STRIDE (Mermaid/DFD) PARCIAL Figura 1 PDF Añadir DFD con límites de confianza.
   ≥18 amenazas (3 por categoría) FALTA PDF 12; MATRIZ 13 Completar ≥18.
   Tabla 8 columnas exactas FALTA PDF 7 col; MATRIZ 7 bloques Reescribir tabla de 8 columnas.
   Validación campos/límites/cantidades/mín. 1 ítem CUMPLE create-order.dto.ts; main.ts —
   Identidad desde JWT CUMPLE orders.service.ts:109; jwt.strategy.ts —
   Producto/precio contra ms-products CUMPLE orders.service.ts:127-154 —
   Aritmética decimal CUMPLE orders.service.ts:38-41,143-156 —
   PK/FK/NOT NULL/CHECK CUMPLE 01-schema-orders.sql —
   UNIQUE FALTA Esquema sin UNIQUE Añadir UNIQUE(order_id, product_id) o justificar.
   Transacción única CUMPLE orders.service.ts:169-211 —
   BD mínimo privilegio FALTA POSTGRES_USER propietario; FDW amplio Rol app con GRANT mínimos + mapping dedicado.
   503/502 controlado CUMPLE internal-clients.service.ts; register-proxies.ts —
   Precio histórico CUMPLE order_items.precio_unitario —
   Zero Trust CUMPLE JWT, internal key, FDW —
   Mínimo Privilegio PARCIAL RBAC OK; BD superusuario; synchronize:true Endurecer BD; desactivar synchronize.
   Shift Left PARCIAL DTO+zod+lint; tests plantilla Pruebas reales unit/e2e.
   Defensa en Profundidad CUMPLE Gateway+JWT+RBAC+DTO+triggers+auditoría —
   compose.yaml en raíz FALTA Solo docker-compose.yml Crear/renombrar y actualizar README.
   Dockerfiles+seeds 3 servicios coherentes PARCIAL users/products seeds; orders SQL init Documentar o añadir seed de orders.
   .env fuera de Git FALTA git ls-files .env y ms-users/.env git rm --cached, .gitignore, rotar secretos.
   .env.example demo CUMPLE .env.example —
   README integrantes/aportes FALTA README.md sin autores Añadir sección.
   README orden desde BD vacía/seeds/pruebas PARCIAL README + GUÍA §3.3 Secuencia numerada en README.
   README ejemplos HTTP PARCIAL MATRIZ (curl); README solo SQL Añadir JSON request/response.
   Pruebas (1)(2)(3) CUMPLE verify-secureshop.sh/.ps1 —
   (4) restricción directa BD PARCIAL test-fdw-security.sql manual Integrar en script con verificación.
   (5) rollback con estado final FALTA compensateReservations sin prueba Probar fallo y verificar orders=0, order_items=0, stock restaurado.
   Prioridades de corrección
6. Sacar .env/ms-users/.env de Git, .gitignore y rotar secretos.
7. Crear STRIDE Markdown con ≥18 amenazas, 8 columnas y DFD de confianza.
8. Prueba automatizada de rollback con verificación de estado final.
9. BD de mínimo privilegio y UNIQUE faltante.
10. Acotar SSE por usuario/rol y evitar token en query.
11. compose.yaml, integrantes/aportes y ejemplos HTTP en README.
    Fortalezas
    Diseño por capas coherente con Zero Trust, validación estricta y recálculo de precios, integridad distribuida real con FDW + triggers parametrizados, auditoría append-only, SoD y manejo controlado de fallos (503/502).
