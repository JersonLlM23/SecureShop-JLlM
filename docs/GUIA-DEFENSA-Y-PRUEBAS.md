# Guía de Defensa y Pruebas — SecureShop

Manual de consulta rápida para la evaluación. Explica la arquitectura, mapea
cada control de seguridad a STRIDE/CWE y al código exacto, y describe las pruebas
en vivo con Swagger y SQL.

---

## 1. Arquitectura y flujo de comunicación

### 1.1 Contenedores y bases de datos

```
                       ┌──────────────────────────────┐
   Cliente / Swagger   │  api-gateway   :3000          │
   http://localhost:3000 ─▶ (NestJS 12 + proxy inverso) │
                       └───────┬───────┬───────┬───────┘
                               │       │       │
                 ┌─────────────┘       │       └─────────────┐
                 ▼                     ▼                     ▼
        ┌────────────────┐   ┌────────────────┐   ┌────────────────┐
        │ ms-users :3001 │   │ms-products :3002│  │ ms-orders :3003│
        └───────┬────────┘   └───────┬────────┘   └───────┬────────┘
                │                    │                     │
         user_db (:5432)      product_db (:5432)      order_db (:5432)
         host 127.0.0.1:5433  host 127.0.0.1:5434      host 127.0.0.1:5435
```

| Contenedor          | Puerto host      | Base de datos | Responsabilidad                                                                |
| ------------------- | ---------------- | ------------- | ------------------------------------------------------------------------------ |
| `api-gateway`       | `3000`           | —             | Único punto de entrada, seguridad perimetral, proxy inverso, Swagger unificado |
| `ms-users`          | `3001`           | `user_db`     | Usuarios, roles, asignación de roles, autenticación JWT                        |
| `ms-products`       | `3002`           | `product_db`  | Categorías, productos y stock                                                  |
| `ms-orders`         | `3003`           | `order_db`    | Órdenes, ítems, auditoría e integridad distribuida vía FDW                     |
| `users-postgres`    | `127.0.0.1:5433` | `user_db`     | PostgreSQL 18                                                                  |
| `products-postgres` | `127.0.0.1:5434` | `product_db`  | PostgreSQL 18                                                                  |
| `orders-postgres`   | `127.0.0.1:5435` | `order_db`    | PostgreSQL 18 + `postgres_fdw` + triggers                                      |

- Red interna: `secureshop-net` (bridge). Los microservicios se resuelven por
  nombre de servicio (`ms-users`, `ms-products`, `ms-orders`).
- `order_db` no accede directamente a las otras bases: usa `postgres_fdw` con
  tablas foráneas **de solo lectura** (`fdw_users`, `fdw_products`) y triggers.
- Despliegue con un solo comando:

```bash
docker compose up --build -d
```

`ms-users` y `ms-products` ejecutan su seed idempotente antes de arrancar
(`CMD ["sh","-c","node dist/database/seed.js && node dist/main.js"]` en cada
`Dockerfile`), por lo que una máquina limpia arranca con roles, usuarios y
productos listos.

### 1.2 Flujo de una petición

1. El cliente llama a `http://localhost:3000/api/v1/...`.
2. El gateway aplica trazabilidad (`X-Request-Id`), cabeceras de seguridad, CORS,
   límite de payload, rate limiting, bloqueo de `/internal/` y luego reenvía el
   request al microservicio dueño de la ruta.
3. `ms-users` valida JWT (HS256, `issuer`, `audience`, `typ=access`,
   `tokenVersion`) y resuelve roles desde `user_db`.
4. Al crear una orden en `ms-orders`, este valida el usuario y consulta precios/
   stock por HTTP interno (`x-internal-key`) contra `ms-users` y `ms-products`,
   guarda la orden y reserva stock.
5. Los triggers `BEFORE INSERT OR UPDATE` de `order_db` validan usuario y
   producto/stock en tiempo real vía `postgres_fdw`.
6. La respuesta vuelve por el gateway preservando `X-Request-Id`.

---

## 2. Métodos y controles de seguridad (STRIDE → CWE → código)

| Amenaza (STRIDE)       | Control                                                                             | CWE               | Archivo / código                                                                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spoofing               | JWT HS256 firmado con `issuer`/`audience`/`typ`; roles y `tokenVersion` en el token | CWE-287 / CWE-290 | `ms-users/src/auth/auth.module.ts`, `ms-users/src/auth/auth.service.ts`                                                                                         |
| Spoofing               | Revocación inmediata de sesión vía `tokenVersion` en logout                         | CWE-613           | `ms-users/src/auth/strategies/jwt.strategy/jwt.strategy.ts`, `ms-users/src/users/users.service.ts` (`incrementTokenVersion`)                                    |
| Spoofing               | Hash de contraseñas con Argon2id                                                    | CWE-916           | `ms-users/src/users/users.service.ts` (`argon2.hash(..., {type: argon2.argon2id})`)                                                                             |
| Spoofing               | Autenticación servicio-a-servicio con `x-internal-key` en tiempo constante          | CWE-290           | `ms-users/src/auth/guards/internal-api-key.guard.ts`, `ms-products/src/auth/guards/internal-api-key.guard.ts`                                                   |
| Elevation of Privilege | RBAC con denegación por defecto (`JwtAuthGuard` + `RolesGuard` globales)            | CWE-284 / CWE-285 | `ms-users/src/app.module.ts` (`APP_GUARD`), `ms-users/src/auth/guards/`                                                                                         |
| Elevation of Privilege | Separation of Duties: doble rol no puede aprobar su propia orden                    | CWE-269           | `ms-orders/src/orders/orders.service.ts` (`updateStatus`)                                                                                                       |
| Repudiation            | Auditoría append-only de asignación/revocación de roles                             | CWE-223 / CWE-778 | `ms-users/src/user-roles/entities/role-audit-log.entity.ts`, `ms-users/src/user-roles/user-roles.service.ts`                                                    |
| Tampering              | Validación estricta de DTOs (`whitelist`, `forbidNonWhitelisted`)                   | CWE-20            | `ms-users/src/main.ts`, `ms-orders/src/main.ts`                                                                                                                 |
| Tampering              | Precio y usuario salen del servidor/JWT, nunca del body del cliente                 | CWE-472           | `ms-orders/src/orders/dto/create-order.dto.ts`, `ms-orders/src/orders/orders.service.ts`                                                                        |
| Tampering              | Reserva de stock transaccional + compensación HTTP si falla la orden                | CWE-362           | `ms-orders/src/orders/orders.service.ts` (`create`, `compensateReservations`), `ms-orders/src/integrations/internal-clients.service.ts` (`releaseProductStock`) |
| Tampering / Injection  | Triggers PL/pgSQL con consultas parametrizadas `EXECUTE ... USING` sobre FDW        | CWE-89 / CWE-20   | `database/orders-init/02-fdw-and-triggers.sql`                                                                                                                  |
| Information Disclosure | Ownership check en consulta de órdenes                                              | CWE-639 / CWE-862 | `ms-orders/src/orders/orders.service.ts` (`findOne`)                                                                                                            |
| Repudiation            | Bitácoras append-only de órdenes, productos y roles                                 | CWE-778           | `ms-orders/src/orders/entities/order-audit-log.entity.ts`, `ms-products/src/products/entities/product-audit-log.entity.ts`, `role-audit-log.entity.ts`          |
| Denial of Service      | Rate limiting (100/min global, 10/min login) y payload máx. 256 kb                  | CWE-770 / CWE-400 | `api-gateway/src/main.ts`, `api-gateway/src/common/middleware/rate-limit.middleware.ts`                                                                         |
| Information Disclosure | Bloqueo perimetral de `/internal/` y cabeceras de seguridad                         | CWE-284           | `api-gateway/src/common/middleware/internal-block.middleware.ts`, `security-headers.middleware.ts`                                                              |

### 2.1 Autenticación JWT (CWE-287 / CWE-290)

- `JwtModule` firma con **HS256**, `issuer=user-service`, `audience=secure-shop-api`
  y expiración (`ms-users/src/auth/auth.module.ts`).
- El payload incluye `sub`, `username`, `roles`, `tokenVersion` y `typ='access'`
  (`ms-users/src/auth/auth.service.ts`).
- `JwtStrategy` valida `typ`, `issuer`, `audience`, algoritmos permitidos y
  compara `payload.tokenVersion` con el de BD en cada request
  (`ms-users/src/auth/strategies/jwt.strategy/jwt.strategy.ts`).
- `POST /api/v1/auth/logout` incrementa `tokenVersion`; los tokens anteriores
  quedan inválidos de inmediato.
- Contraseñas con **Argon2id**; el login compara también contra un hash ficticio
  para reducir diferencias de tiempo (`ms-users/src/auth/auth.service.ts`).

### 2.2 Comunicación interna (CWE-290)

- `ms-orders` llama a `ms-users`/`ms-products` con `x-internal-key`
  (`ms-orders/src/integrations/internal-clients.service.ts`).
- Los guards comparan la clave con `crypto.timingSafeEqual` y longitudes iguales
  (`ms-users/src/auth/guards/internal-api-key.guard.ts`,
  `ms-products/src/auth/guards/internal-api-key.guard.ts`).
- El gateway rechaza cualquier ruta que contenga `/internal/` con `403` antes de
  proxear (`api-gateway/src/common/middleware/internal-block.middleware.ts`).

### 2.3 RBAC (CWE-284 / CWE-285)

- `JwtAuthGuard` y `RolesGuard` están registrados como `APP_GUARD` globales en
  `ms-users/src/app.module.ts`, por lo que **todo endpoint requiere autenticación
  salvo los marcados `@Public()`**, y los que declaran `@Roles(...)` exigen el rol.
- `RolesGuard` compara los roles del usuario (resueltos desde `user_db`) contra los
  requeridos y usa `ForbiddenException` si no coincide.

### 2.4 Separation of Duties y auditoría de roles (CWE-269 / CWE-223)

- En `ms-orders/src/orders/orders.service.ts` (`updateStatus`) se compara
  `order.userId === user.userId` **antes** de aprobar/rechazar; un usuario con
  `CLIENTE` + `OPERADOR` no puede aprobar su propia orden (`403`).
- `POST /api/v1/user-roles` y `DELETE /api/v1/user-roles/:userId/:roleId` escriben
  en `role_audit_logs` dentro de la **misma transacción** que el cambio de rol:
  si falla la auditoría, se revierte el cambio (fail-closed). Campos:
  `actor_user_id`, `target_user_id`, `role_id`, `accion` (`ASSIGN`/`REVOKE`),
  `request_id`, `fecha_evento`
  (`ms-users/src/user-roles/user-roles.service.ts`,
  `ms-users/src/user-roles/entities/role-audit-log.entity.ts`).
- Esto evita que un administrador se asigne un rol, opere y luego se lo quite para
  borrar rastros: la asignación y la revocación quedan registradas con actor y
  objetivo.

### 2.5 Integridad de pedidos en 3 capas (CWE-20 / CWE-89)

1. **DTO estricto**: `CreateOrderDto` solo acepta `items`; `ValidationPipe` con
   `forbidNonWhitelisted` devuelve `400` si el cliente envía `precio` o `userId`.
2. **Transacción + compensación**: `OrdersService.create` valida usuario, consulta
   precio/stock reales, guarda orden/ítems y reserva stock; si algo falla, el
   `catch` llama `compensateReservations` que ejecuta
   `PATCH /api/v1/products/internal/:id/release-stock` para cada reserva aplicada
   (`ms-orders/src/orders/orders.service.ts`, `internal-clients.service.ts`).
3. **Triggers FDW**: `BEFORE INSERT OR UPDATE OF user_id` en `orders` y
   `BEFORE INSERT OR UPDATE OF product_id, cantidad` en `order_items` validan
   existencia/estado y stock con `EXECUTE '... $1 ... $2' USING ...` (consultas
   parametrizadas) en `database/orders-init/02-fdw-and-triggers.sql`.

### 2.6 Otros controles

- **Ownership check**: `GET /api/v1/orders/:id` solo permite al dueño o a un
  `OPERADOR` (`CWE-639`/`CWE-862`).
- **Auditoría append-only**: `order_audit_logs`, `product_audit_logs`,
  `role_audit_logs` (`CWE-778`).
- **SSE**: `GET /api/v1/orders/events/stream` autentica por `Authorization` o
  `?token=` y emite eventos sin buffering a través del gateway.
- **Gateway**: rate limiting, payload `256kb`, cabeceras `nosniff`/`DENY`/
  `no-referrer`, `X-Powered-By` oculto y CORS configurable.

### 2.7 Matriz de permisos por endpoint

| Endpoint                                                                                                         | Acceso                                           |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `POST /api/v1/auth/login`                                                                                        | Público                                          |
| `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`                                                                | Autenticado                                      |
| `POST /api/v1/users`                                                                                             | `ADMIN`                                          |
| `GET /api/v1/users`, `GET /api/v1/users/cedula/:cedula`, `GET /api/v1/users/:id`, `GET /api/v1/users/:id/avatar` | `ADMIN`, `OPERADOR`                              |
| `GET/PATCH /api/v1/users/me`                                                                                     | Autenticado                                      |
| `PATCH/DELETE /api/v1/users/:id`, `PATCH /api/v1/users/:id/password`                                             | `ADMIN`                                          |
| `GET /api/v1/users/internal/:id`                                                                                 | `x-internal-key`                                 |
| `POST /api/v1/roles`                                                                                             | `ADMIN`                                          |
| `GET /api/v1/roles`, `GET /api/v1/roles/:id`                                                                     | `ADMIN`, `OPERADOR`                              |
| `PATCH/DELETE /api/v1/roles/:id`                                                                                 | `ADMIN`                                          |
| `POST /api/v1/user-roles`                                                                                        | `ADMIN`                                          |
| `GET /api/v1/user-roles/user/:userId`                                                                            | `ADMIN`, `OPERADOR`                              |
| `DELETE /api/v1/user-roles/:userId/:roleId`                                                                      | `ADMIN`                                          |
| `POST/PATCH/DELETE /api/v1/modulos...`, `/menus...`, `/roles/:roleId/modulos...`                                 | `ADMIN`                                          |
| `GET /api/v1/modulos...`, `/menus...`, `/roles/:roleId/modulos`                                                  | `ADMIN`, `OPERADOR`                              |
| `GET /api/v1/menus/mis-roles`                                                                                    | Autenticado                                      |
| `GET /api/v1/products`, `GET /api/v1/products/:id`, `GET /api/v1/categories`, `GET /api/v1/categories/:id`       | Autenticado                                      |
| `POST/PATCH/DELETE /api/v1/products`, `/categories`                                                              | `OPERADOR`                                       |
| `GET /api/v1/products/internal/:id`, `PATCH .../reserve-stock`, `PATCH .../release-stock`                        | `x-internal-key`                                 |
| `POST /api/v1/orders`                                                                                            | `CLIENTE`                                        |
| `GET /api/v1/orders`, `GET /api/v1/orders/:id`                                                                   | `CLIENTE`, `OPERADOR` (ownership para `CLIENTE`) |
| `PATCH /api/v1/orders/:id/status`                                                                                | `OPERADOR` (SoD bloquea propias órdenes)         |
| `GET /api/v1/orders/events/stream`                                                                               | Autenticado (header o `?token=`)                 |
| `GET /api/v1/health`                                                                                             | Público (gateway agregado)                       |

---

## 3. Guía paso a paso de pruebas en vivo

### 3.1 Credenciales iniciales

| Usuario    | Rol        | Contraseña            |
| ---------- | ---------- | --------------------- |
| `admin`    | `ADMIN`    | `AdminSeguro2026!`    |
| `operador` | `OPERADOR` | `OperadorSeguro2026!` |
| `nataly`   | `CLIENTE`  | `ClienteSeguro2026!`  |

Swagger unificado: <http://localhost:3000/docs>. Use el selector superior para
cambiar entre `User Service`, `Product Service` y `Order Service`.

### 3.2 Secuencia en Swagger

1. **Login y Authorize**
   - `POST /api/v1/auth/login` con `{"identifier":"admin","password":"AdminSeguro2026!"}`.
   - Copie `accessToken`, pulse **Authorize** y péguelo.
2. **ADMIN no puede operar como vendedor/cliente**
   - `POST /api/v1/products` con un body válido → **403**.
   - `POST /api/v1/orders` con `items` → **403**.
   - Para un body de producto válido necesita `categoryId`: obténgalo de
     `GET /api/v1/products` (campo `data[0].category.id`) o
     `GET /api/v1/categories`.
3. **OPERADOR crea producto**
   - Re-login como `operador` y Authorize.
   - `POST /api/v1/products` con `{nombre, descripcion, precio, stock, categoryId}`
     → **201**.
4. **CLIENTE crea orden y sufre los controles**

- Re-login como `nataly` y Authorize.
- `GET /api/v1/products` → copie un `id` de producto.
- `POST /api/v1/orders` con `{"items":[{"productId":"<id>","cantidad":1}]}` → **201**.
- `POST /api/v1/orders` agregando `"precio":0` o `"userId":"..."` → **400**
  (`forbidNonWhitelisted`).
- `PATCH /api/v1/orders/<id>/status` con `{"estado":"APROBADA"}` → **403**
  (un `CLIENTE` no puede aprobar).

5. **OPERADOR aprueba la orden del cliente**
   - Re-login como `operador`, Authorize.
   - `PATCH /api/v1/orders/<id>/status` con `{"estado":"APROBADA"}` → **200**.
6. **Separation of Duties con doble rol**
   - Como `admin`: `POST /api/v1/users` con `roleId` del rol `CLIENTE` (obtenido de
     `GET /api/v1/roles`) para crear un usuario dual.
   - `POST /api/v1/user-roles` para asignarle además `OPERADOR`.
   - Login con ese usuario (contraseña inicial = su cédula), cree una orden y
     `PATCH /api/v1/orders/<id>/status` sobre su propia orden → **403**
     (SoD).

> Atajo: los scripts `scripts/verify-secureshop.ps1` / `.sh` ejecutan toda esta
> secuencia automáticamente y verifican los códigos esperados.

### 3.3 Prueba desde cero (destructiva)

```bash
docker compose down -v
docker compose up --build -d
```

Espere a que las tres bases estén `healthy` y el gateway responda:

```bash
docker compose ps
curl -s http://localhost:3000/api/v1/health
```

### 3.4 Demostración de `postgres_fdw` y triggers (copiar y pegar)

Obtener IDs reales:

```bash
docker exec -it orders-postgres psql -U order_app -d order_db -c "SELECT id, username FROM public.fdw_users;"
docker exec -it orders-postgres psql -U order_app -d order_db -c "SELECT id, nombre, stock FROM public.fdw_products;"
```

**Rechazo de `user_id` inexistente (SQLSTATE 23503):**

```bash
docker exec -it orders-postgres psql -U order_app -d order_db -c "INSERT INTO public.orders (user_id, estado, total) VALUES ('00000000-0000-4000-8000-000000000999','PENDIENTE',100);"
```

Resultado esperado:
`ERROR: INTEGRIDAD_BD_VIOLADA: El usuario ... no existe o está inactivo en user_db`.

**Rechazo de `product_id` inexistente (SQLSTATE 23503):**

```bash
docker exec -it orders-postgres psql -U order_app -d order_db -c "INSERT INTO public.order_items (order_id, product_id, cantidad, precio_unitario, subtotal) VALUES ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000888',1,50,50);"
```

Resultado esperado:
`ERROR: INTEGRIDAD_BD_VIOLADA: El producto ... no existe o está inactivo en product_db`.

También puede ejecutar el script completo:

```bash
docker compose exec -T orders-postgres psql -U order_app -d order_db < database/test-fdw-security.sql
```

### 3.5 Consulta de las tablas de auditoría

```bash
# Asignación/revocación de roles (user_db)
docker exec -it users-postgres psql -U user_app -d user_db -c "SELECT ral.accion, au.username AS actor, tu.username AS target, r.rol, ral.fecha_evento FROM public.role_audit_logs ral LEFT JOIN public.users au ON au.id=ral.actor_user_id LEFT JOIN public.users tu ON tu.id=ral.target_user_id LEFT JOIN public.roles r ON r.id=ral.role_id ORDER BY ral.fecha_evento DESC;"

# Órdenes (order_db)
docker exec -it orders-postgres psql -U order_app -d order_db -c "SELECT order_id, actor_user_id, accion, estado_anterior, estado_nuevo, request_id, fecha_evento FROM public.order_audit_logs ORDER BY fecha_evento DESC LIMIT 10;"

# Productos (product_db)
docker exec -it products-postgres psql -U product_app -d product_db -c "SELECT product_id, actor_user_id, accion, stock_anterior, stock_nuevo, request_id, fecha_evento FROM public.product_audit_logs ORDER BY fecha_evento DESC LIMIT 10;"
```

### 3.6 Verificación automatizada

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\verify-secureshop.ps1
```

```bash
./scripts/verify-secureshop.sh
```

Ambos validan: health agregado, bloqueo `/internal/`, cabeceras, logins, matriz de
roles, `forbidNonWhitelisted`, auto-aprobación bloqueada y SoD.

---

## 4. Checklist rápido de defensa

- [ ] `docker compose up --build -d` levanta todo desde cero (incluso sin `.env`).
- [ ] `GET /api/v1/health` devuelve `status: ok` para los 3 servicios.
- [ ] Swagger unificado en `/docs` con las 3 especificaciones.
- [ ] `ADMIN` recibe `403` al crear producto/orden; `OPERADOR` recibe `403` al
      crear usuario/orden pero `201` al crear producto.
- [ ] `CLIENTE` recibe `400` al inyectar `precio`/`userId` y `403` al intentar
      aprobar su orden.
- [ ] `OPERADOR` aprueba la orden del cliente (`200`).
- [ ] Usuario con doble rol no puede auto-aprobar (`403`).
- [ ] Triggers FDW rechazan `user_id`/`product_id` inexistentes.
- [ ] `role_audit_logs` registra `ASSIGN` y `REVOKE` con actor, objetivo y timestamp.
- [ ] `scripts/verify-secureshop.ps1` y `.sh` terminan con `0 FAIL`.
