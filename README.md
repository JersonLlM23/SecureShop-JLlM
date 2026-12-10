# SecureShop-JLlM

SecureShop es una plataforma de comercio electrónico construida con una
arquitectura de **microservicios** sobre NestJS 12, PostgreSQL 18 y Docker
Compose. Cada dominio tiene su propio servicio y su propia base de datos, y
todas las peticiones externas pasan por un **API Gateway** único.

## Arquitectura

| Componente    | Puerto host | Base de datos | Responsabilidad                                                 |
| ------------- | ----------- | ------------- | --------------------------------------------------------------- |
| `api-gateway` | `3000`      | —             | Punto de entrada único, seguridad perimetral, Swagger unificado |
| `ms-users`    | `3001`      | `user_db`     | Usuarios, roles, autenticación JWT                              |
| `ms-products` | `3002`      | `product_db`  | Categorías, productos, stock                                    |
| `ms-orders`   | `3003`      | `order_db`    | Órdenes, ítems, auditoría, integridad vía FDW                   |

- Las bases de datos exponen sus puertos solo en `127.0.0.1`
  (`5433`, `5434`, `5435`).
- `ms-orders` valida la integridad contra `user_db` y `product_db` mediante
  `postgres_fdw` y triggers PL/pgSQL.
- El gateway agrega un `health` consolidado, bloquea rutas `/internal/`,
  aplica rate limiting, limita el payload y reenvía un `X-Request-Id`.

## Requisitos

- Docker y Docker Compose v2.
- (Opcional, para los scripts de verificación) PowerShell 5.1+ o Bash + `curl` + `node`.

## Configuración

```powershell
Copy-Item .env.example .env      # PowerShell
```

```bash
cp .env.example .env             # Bash
```

Ajuste los secretos de `.env` si es necesario (`JWT_SECRET`,
`INTERNAL_API_KEY`, contraseñas de bases de datos). El archivo ya trae valores
válidos para un entorno local.

## Levantar el sistema

```bash
docker compose up --build -d
```

Al iniciar, `ms-users` y `ms-products` ejecutan su seed de forma **idempotente**
(roles `ADMIN`, `OPERADOR`, `CLIENTE`; usuarios base y productos iniciales)
antes de arrancar el servidor HTTP.

Verificar el estado:

```bash
docker compose ps
docker compose logs -f api-gateway
```

Detener:

```bash
docker compose down          # conserva datos
docker compose down -v       # elimina datos y reinicia desde cero
```

## URLs principales

- API Gateway: <http://localhost:3000/api/v1>
- Health agregado: <http://localhost:3000/api/v1/health>
- Swagger unificado: <http://localhost:3000/docs>

Desde `http://localhost:3000/docs` use el selector superior para cambiar entre:

1. `User Service (ms-users)` → `/docs-json/users`
2. `Product Service (ms-products)` → `/docs-json/products`
3. `Order Service (ms-orders)` → `/docs-json/orders`

Para autenticarse en Swagger use `POST /api/v1/auth/login`, copie el
`accessToken` y péguelo con el botón **Authorize** (`Bearer <token>`).

## Credenciales de prueba

| Usuario    | Rol        | Contraseña            |
| ---------- | ---------- | --------------------- |
| `admin`    | `ADMIN`    | `AdminSeguro2026!`    |
| `operador` | `OPERADOR` | `OperadorSeguro2026!` |
| `nataly`   | `CLIENTE`  | `ClienteSeguro2026!`  |

## Verificación integral de seguridad

Los scripts validan a través del gateway: logins, control de roles,
`forbidNonWhitelisted`, bloqueo de auto-aprobación y **Separation of Duties**.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\verify-secureshop.ps1
```

```bash
chmod +x ./scripts/verify-secureshop.sh
./scripts/verify-secureshop.sh
```

Ambos aceptan una URL base alternativa, por ejemplo
`http://localhost:3000/api/v1`.

## Demostración del trigger `postgres_fdw` en `orders-postgres`

Consultar las tablas foráneas y obtener IDs válidos:

```bash
docker compose exec -T orders-postgres psql -U order_app -d order_db -c "\det+"
docker compose exec -T orders-postgres psql -U order_app -d order_db -c "SELECT id, username FROM public.fdw_users;"
docker compose exec -T orders-postgres psql -U order_app -d order_db -c "SELECT id, nombre, stock FROM public.fdw_products;"
```

**Caso válido** (use un `USER_ID` de `fdw_users` y un `PRODUCT_ID` de
`fdw_products` con stock suficiente):

```bash
docker compose exec -T orders-postgres psql -U order_app -d order_db -c "
BEGIN;
WITH nueva AS (
  INSERT INTO public.orders (user_id, estado, total)
  VALUES ('<USER_ID>', 'PENDIENTE', 1500)
  RETURNING id
)
INSERT INTO public.order_items (order_id, product_id, cantidad, precio_unitario, subtotal)
SELECT id, '<PRODUCT_ID>', 1, 1500, 1500 FROM nueva;
COMMIT;"
```

**Caso inválido — usuario inexistente** (debe fallar con SQLSTATE `23503`):

```bash
docker compose exec -T orders-postgres psql -U order_app -d order_db -c "
BEGIN;
INSERT INTO public.orders (user_id, estado, total)
VALUES ('00000000-0000-4000-8000-000000000000', 'PENDIENTE', 10);
COMMIT;"
```

**Caso inválido — stock insuficiente** (debe fallar con SQLSTATE `23514`):

```bash
docker compose exec -T orders-postgres psql -U order_app -d order_db -c "
BEGIN;
WITH nueva AS (
  INSERT INTO public.orders (user_id, estado, total)
  VALUES ('<USER_ID>', 'PENDIENTE', 999999)
  RETURNING id
)
INSERT INTO public.order_items (order_id, product_id, cantidad, precio_unitario, subtotal)
SELECT id, '<PRODUCT_ID>', 999999, 1, 999999 FROM nueva;
COMMIT;"
```

Errores esperados: `INTEGRIDAD_BD_VIOLADA: El usuario ... no existe o está inactivo`
y `INTEGRIDAD_BD_VIOLADA: Stock insuficiente ...`. El trigger se ejecuta dentro
de `orders-postgres` y consulta las bases remotas en tiempo real.

## Seguridad implementada

- JWT HS256 con `issuer`/`audience`/`typ=access` verificados en cada servicio.
- Autorización por roles (`ADMIN`, `OPERADOR`, `CLIENTE`).
- Rutas `/internal/` protegidas por `x-internal-key` y bloqueadas en el gateway.
- Rate limiting global (100/min) y estricto en login (10/min) en el gateway.
- Payload máximo de `256kb`, cabeceras de seguridad y CORS configurable.
- Trazabilidad con `X-Request-Id` y auditoría en `product_audit_logs` y
  `order_audit_logs`.
- Separation of Duties: un operador no puede aprobar sus propias órdenes.

## Integrantes del Equipo y Aportes

**Jerson Stiven Llumiquinga Moreno — proyecto individual. No hay pareja; desarrollé y probé el proyecto completo en forma individual.**

Aportes realizados:

- Arquitectura Docker Compose y aislamiento de `user_db`, `product_db` y `order_db`.
- Implementación de NestJS en API Gateway, usuarios, productos y órdenes.
- Autenticación Argon2id/JWT, RBAC, guards globales y controles internos.
- Integridad distribuida con `postgres_fdw`, triggers, auditoría y Separation of Duties.
- Seeds idempotentes, scripts de verificación Bash/PowerShell y pruebas Swagger.

## Arranque reproducible desde una base vacía

1. Copie `.env.example` a `.env` y ajuste secretos solo para su entorno local.
2. Cree todas las imágenes y volúmenes desde cero:

```bash
docker compose -f compose.yaml down -v
docker compose -f compose.yaml up --build -d
```

3. Compose espera las bases saludables y inicia los seeds en este orden: `ms-users` → `ms-products` → `ms-orders`. `ms-orders` espera brevemente a los microservicios y crea, solo si `orders` está vacía, una orden `PENDIENTE` y otra `APROBADA` con `nataly` y `operador`.
4. Confirme el estado:

```bash
docker compose -f compose.yaml ps
curl -s http://localhost:3000/api/v1/health
```

5. Ejecute la batería completa:

```bash
bash scripts/verify-secureshop.sh
```

## Ejemplos HTTP JSON

### Login

Solicitud:

```http
POST /api/v1/auth/login
Content-Type: application/json

{"identifier":"nataly","password":"ClienteSeguro2026!"}
```

Respuesta exitosa:

```json
{
  "accessToken": "<JWT>",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "<UUID>",
    "username": "nataly",
    "email": "nataly@secureshop.ec",
    "roles": ["CLIENTE"]
  }
}
```

### Crear orden válida

```http
POST /api/v1/orders
Authorization: Bearer <JWT_CLIENTE>
Content-Type: application/json

{"items":[{"productId":"<UUID_PRODUCTO_VALIDO>","cantidad":1}]}
```

Respuesta `201`:

```json
{
  "id": "<UUID_ORDEN>",
  "userId": "<UUID_NATALY>",
  "estado": "PENDIENTE",
  "total": "<TOTAL_OFICIAL>",
  "items": [{ "productId": "<UUID_PRODUCTO_VALIDO>", "cantidad": 1 }]
}
```

### Crear orden rechazada

```json
{
  "items": [
    { "productId": "00000000-0000-4000-8000-000000000888", "cantidad": 1 }
  ]
}
```

Respuesta controlada `400`, `404` o `409`:

```json
{
  "statusCode": 404,
  "message": "Producto 00000000-0000-4000-8000-000000000888 no disponible",
  "requestId": "<X-REQUEST-ID>"
}
```

### Listar órdenes

```http
GET /api/v1/orders?page=1&limit=20
Authorization: Bearer <JWT>
```

Respuesta `200`:

```json
{
  "data": [{ "id": "<UUID_ORDEN>", "estado": "PENDIENTE", "total": "<TOTAL>" }],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

### Cambiar estado

```http
PATCH /api/v1/orders/<UUID_ORDEN>/status
Authorization: Bearer <JWT_OPERADOR>
Content-Type: application/json

{"estado":"APROBADA"}
```

Respuesta `200`:

```json
{ "id": "<UUID_ORDEN>", "estado": "APROBADA", "aprobadoPor": "<UUID_OPERADOR>" }
```

### Canal SSE

```http
GET /api/v1/orders/events/stream
Authorization: Bearer <JWT>
Accept: text/event-stream
```

No se acepta `?token=`. Un `CLIENTE` recibe únicamente eventos cuyo `userId` coincida con su sujeto; un `OPERADOR` recibe todos los eventos.
