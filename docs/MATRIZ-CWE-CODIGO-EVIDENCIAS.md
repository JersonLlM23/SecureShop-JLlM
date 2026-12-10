# MATRIZ CWE ↔ CÓDIGO ↔ EVIDENCIAS — SecureShop

Guía de consulta ultrarrápida para defender en vivo cada fila de la **Tabla 2** del informe
`docs/STRIDE_CWE_LlumiquingaM.pdf`. Para cada amenaza se incluyen **7 bloques**: CWE/STRIDE,
escenario de ataque, mitigación real, rutas exactas, código real, prueba en Swagger y prueba en
consola (curl/SQL).

> **Cómo usar este documento durante la defensa**
> 1. Busque la fila del informe en la tabla índice.
> 2. Pulse el enlace para saltar a la ficha.
> 3. Muestre el código del bloque 5 (ruta + líneas del bloque 4) y ejecute la prueba del bloque 6 o 7.
> 4. Los ejemplos asumen el stack levantado con `docker compose up --build -d` y los usuarios seed:
>    `admin / AdminSeguro2026!`, `operador / OperadorSeguro2026!`, `nataly / ClienteSeguro2026!`.
>
> **Honestidad técnica:** donde el informe proponía un control de infraestructura (MFA, mTLS, cuotas
> de CPU/RAM), la ficha indica explícitamente cuál es el **equivalente implementado en código** y qué
> parte queda como recomendación. Esto evita que el docente encuentre una promesa que el código no cumple.

---

## Tabla índice

| # | STRIDE | CWE | Amenaza del informe | Evidencia principal | Ir |
|:-:|:------:|-----|---------------------|---------------------|----|
| 1 | S | **CWE-287** | Suplantación de identidad de usuario | `auth.service.ts`, `jwt.strategy.ts` | [→](#cwe-287) |
| 2 | S | **CWE-290** | Suplantación de servicios | `internal-api-key.guard.ts`, `internal-block.middleware.ts` | [→](#cwe-290) |
| 3 | T | **CWE-285** | Manipulación de información de productos | `products.controller.ts` | [→](#cwe-285) |
| 4 | T | **CWE-20** | Manipulación de pedidos | `create-order.dto.ts`, `orders.service.ts`, `02-fdw-and-triggers.sql` | [→](#cwe-20) |
| 5 | R | **CWE-778** | Repudio de creación de pedidos | `order_audit_logs`, `orders.service.ts` | [→](#cwe-778) |
| 6 | R | **CWE-223** | Repudio de modificaciones administrativas | `product_audit_logs`, `role_audit_logs` | [→](#cwe-223) |
| 7 | I | **CWE-200** | Exposición de información de usuarios | `user.entity.ts`, `all-exceptions.filter.ts` | [→](#cwe-200) |
| 8 | I | **CWE-639** | Exposición de información de pedidos | `orders.service.ts` (`findOne`) | [→](#cwe-639) |
| 9 | D | **CWE-770** | Saturación del API Gateway | `rate-limit.middleware.ts`, `main.ts` gateway | [→](#cwe-770) |
| 10 | D | **CWE-400** | Agotamiento de recursos en microservicios | `pagination-query.dto.ts`, `internal-clients.service.ts` | [→](#cwe-400) |
| 11 | E | **CWE-284** | Acceso a funciones administrativas | `app.module.ts` (`APP_GUARD`), guards | [→](#cwe-284) |
| 12 | E | **CWE-862** | Acceso no autorizado a pedidos de otros usuarios | `orders.service.ts` (`findAll`) | [→](#cwe-862) |
| 13 | E (anexo) | **CWE-269** | Abuso multi-rol `CLIENTE` + `OPERADOR` | `orders.service.ts` (`updateStatus`) | [→](#cwe-269) |

**Atajos de puertos:** Gateway `http://localhost:3000`; microservicios directos `:3001` (users),
`:3002` (products), `:3003` (orders); bases `:5433`/`:5434`/`:5435`.

---

<a id="cwe-287"></a>
## 1. S — CWE-287: Improper Authentication

### 1. Identificador CWE y categoría STRIDE
**S — CWE-287: Improper Authentication** (propiedad afectada: autenticación).

### 2. Amenaza y escenario de ataque
Un atacante reutiliza credenciales robadas de un usuario para autenticarse en SecureShop y consultar
información o crear pedidos en su nombre. En el flujo real el punto de entrada es
`POST /api/v1/auth/login`; también se considera el **replay** de un JWT capturado después de que el
usuario cerró sesión.

### 3. Mitigación implementada en SecureShop
- Contraseñas almacenadas con **Argon2id** (`argon2.hash(..., { type: argon2.argon2id })`).
- Login con **Argon2id verify** y un **hash ficticio** cuando el usuario no existe, para reducir la
  diferencia temporal entre “usuario inexistente” y “contraseña incorrecta”.
- JWT **HS256** firmado con `issuer`, `audience`, `typ='access'` y expiración corta (900 s = 15 min).
- **`tokenVersion`** dentro del JWT y comparado contra PostgreSQL en cada request de `ms-users`;
  `POST /auth/logout` incrementa `tokenVersion`, invalidando los tokens previos de inmediato.
- **Throttling** de login: 5/min en `ms-users` y 10/min en el gateway.

> **Honestidad técnica:** no se implementó MFA real. El equivalente en código es
> **Argon2id + JWT firmado de vida corta + revocación por `tokenVersion` + throttling**.
> Además, `tokenVersion` se valida en `ms-users`; `ms-products` y `ms-orders` validan firma,
> `iss`, `aud`, `typ` y expiración (no consultan `user_db`). La ventana máxima de un token
> robado en esos servicios es la expiración de 15 minutos.

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-users/src/auth/auth.module.ts:25-30` — firma HS256, expiración, issuer y audience.
- `ms-users/src/auth/auth.service.ts:35-37,48-54,72-80,102-104` — Argon2id, verify, payload y logout.
- `ms-users/src/auth/strategies/jwt.strategy/jwt.strategy.ts:24-35,43-45,73-75` — extracción del Bearer, validación de claims y `tokenVersion`.
- `ms-users/src/users/users.service.ts:69,355-371` — hash inicial y `incrementTokenVersion`.
- `ms-users/src/auth/auth.controller.ts:27-32` — throttle de login.

### 5. Fragmento de código real
```ts
// ms-users/src/auth/auth.module.ts:25-30
signOptions: {
  algorithm: 'HS256',
  expiresIn: config.get<number>('JWT_EXPIRES_IN_SECONDS') ?? 900,
  issuer: config.getOrThrow<string>('JWT_ISSUER'),
  audience: config.getOrThrow<string>('JWT_AUDIENCE'),
},
```

```ts
// ms-users/src/auth/auth.service.ts:35-37 y 48-54
this.dummyHash = await argon2.hash(randomBytes(32).toString('hex'), {
  type: argon2.argon2id,
});

const hash = user?.passwordHash ?? this.dummyHash;

const validPassword = await argon2.verify(hash, dto.password);

if (!user || !validPassword) {
  throw new UnauthorizedException('Credenciales inválidas');
}
```

```ts
// ms-users/src/auth/auth.service.ts:72-80
const payload: JwtPayload = {
  sub: user.id,
  username: user.username,
  roles,
  tokenVersion: user.tokenVersion,
  typ: 'access',
};

const accessToken = await this.jwtService.signAsync(payload);
```

```ts
// ms-users/src/auth/strategies/jwt.strategy/jwt.strategy.ts:26-35,43-45,73-75
ignoreExpiration: false,
secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
issuer: configService.getOrThrow<string>('JWT_ISSUER'),
audience: configService.getOrThrow<string>('JWT_AUDIENCE'),
algorithms: ['HS256'],
...
if (payload.typ !== 'access') {
  throw new UnauthorizedException('Token inválido');
}
...
if (payload.tokenVersion !== user.tokenVersion) {
  throw new UnauthorizedException('La sesión ha expirado');
}
```

```ts
// ms-users/src/auth/auth.controller.ts:27-32
@Throttle({
  default: {
    limit: 5,
    ttl: 60_000,
  },
})
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `User Service (ms-users)`.
- **Paso 1:** `POST /api/v1/auth/login`
  ```json
  {"identifier":"admin","password":"AdminSeguro2026!"}
  ```
  Esperado: **200** con `accessToken`, `tokenType: "Bearer"` y `expiresIn: 900`.
- **Paso 2:** botón **Authorize** → pegar el `accessToken` (sin escribir “Bearer”, Swagger lo agrega).
- **Paso 3:** `GET /api/v1/auth/me` → **200** con `userId`, `username`, `roles`.
- **Paso 4:** `POST /api/v1/auth/logout` → **204 No Content**.
- **Paso 5:** repetir `GET /api/v1/auth/me` con el mismo token → **401** `{"message":"La sesión ha expirado"}`.
- **Prueba negativa:** login con `{"identifier":"admin","password":"incorrecta"}` → **401**.
- **Prueba de throttling:** repetir el login fallido; a partir de la 6.ª solicitud en el mismo minuto
  → **429 Too Many Requests**.

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1

# 1) Login correcto y captura del token
TOKEN=$(curl -s -X POST "$BASE/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"admin","password":"AdminSeguro2026!"}' | jq -r '.accessToken')
echo "token obtenido: ${TOKEN:0:25}..."

# 2) /auth/me con token válido
curl -s -o /dev/null -w 'me=%{http_code}\n' "$BASE/auth/me" \
  -H "Authorization: Bearer $TOKEN"

# 3) Logout (incrementa tokenVersion)
curl -s -o /dev/null -w 'logout=%{http_code}\n' -X POST "$BASE/auth/logout" \
  -H "Authorization: Bearer $TOKEN"

# 4) Reuso del token viejo (debe fallar)
curl -s -w '\nme_token_viejo=%{http_code}\n' "$BASE/auth/me" \
  -H "Authorization: Bearer $TOKEN"

# 5) Fuerza bruta controlada (6 intentos)
for i in $(seq 1 6); do
  curl -s -o /dev/null -w "intento$i=%{http_code}\n" -X POST "$BASE/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"identifier":"admin","password":"mala"}'
done
```

**Salida esperada:**
```
me=200
logout=204
{"statusCode":401,"message":"La sesión ha expirada"...}
me_token_viejo=401
intento1=401 ... intento5=401 intento6=429
```

---

<a id="cwe-290"></a>
## 2. S — CWE-290: Authentication Bypass by Spoofing

### 1. Identificador CWE y categoría STRIDE
**S — CWE-290: Authentication Bypass by Spoofing** (suplantación de servicios).

### 2. Amenaza y escenario de ataque
Un atacante simula ser un microservicio (o llama directamente a un endpoint interno) para obtener
información o ejecutar operaciones restringidas entre servicios. En SecureShop el objetivo serían
rutas como `/api/v1/users/internal/:id`, `/api/v1/products/internal/:id`,
`/internal/:id/reserve-stock` y `/internal/:id/release-stock`.

### 3. Mitigación implementada en SecureShop
- **Bloqueo perimetral en el Gateway:** cualquier path que contenga `/internal/` se rechaza con
  **403** antes de llegar al microservicio.
- **`InternalApiKeyGuard`** en `ms-users` y `ms-products`: exige header `x-internal-key` y lo compara
  con `crypto.timingSafeEqual`, verificando primero que las longitudes coincidan.
- `ms-orders` envía la clave en todas sus llamadas internas (`buildHeaders`).
- La clave se define por entorno (`INTERNAL_API_KEY`, mínimo 32 caracteres).

> **Honestidad técnica:** el informe proponía **mTLS con certificados X.509**. Aquí el equivalente en
> código es un **secreto compartido comparado en tiempo constante + bloqueo perimetral + aislamiento
> de red Docker**. No hay mTLS; la confianza depende de la clave compartida y de que los puertos
> internos no estén expuestos públicamente.

### 4. Ruta(s) exacta(s) del archivo(s)
- `api-gateway/src/common/middleware/internal-block.middleware.ts:3,14-22` — bloqueo `/internal/`.
- `ms-users/src/auth/guards/internal-api-key.guard.ts:19-39`.
- `ms-products/src/auth/guards/internal-api-key.guard.ts:19-39`.
- `ms-orders/src/integrations/internal-clients.service.ts:48-59` — envío de la clave interna.

### 5. Fragmento de código real
```ts
// api-gateway/src/common/middleware/internal-block.middleware.ts:3,14-22
const INTERNAL_ROUTE = /\/internal\//i;
...
if (INTERNAL_ROUTE.test(req.path)) {
  res.status(403).json({
    statusCode: 403,
    message: 'Acceso a rutas internas bloqueado por el API Gateway',
    timestamp: new Date().toISOString(),
    path: req.path,
  });
  return;
}
```

```ts
// ms-users/src/auth/guards/internal-api-key.guard.ts:27-36
const expectedKey = this.configService.getOrThrow<string>('INTERNAL_API_KEY');
const providedBuffer = Buffer.from(providedHeader, 'utf8');
const expectedBuffer = Buffer.from(expectedKey, 'utf8');

if (
  providedBuffer.length !== expectedBuffer.length ||
  !timingSafeEqual(providedBuffer, expectedBuffer)
) {
  throw new UnauthorizedException('API key interna inválida');
}
```

```ts
// ms-orders/src/integrations/internal-clients.service.ts:48-59
private buildHeaders(requestId?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'x-internal-key': this.configService.getOrThrow<string>('INTERNAL_API_KEY'),
  };

  if (requestId) {
    headers['x-request-id'] = requestId;
  }

  return headers;
}
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `Product Service (ms-products)` (también aplica a `User Service`).
- **Endpoint:** `GET /api/v1/products/internal/{id}`.
- **Autenticación:** cualquier usuario (`admin`, `operador` o `nataly`) o incluso sin token.
- **ID de ejemplo:** cualquier UUID v4, por ejemplo `00000000-0000-4000-8000-000000000001`.
- **Resultado esperado:** **403** con `"Acceso a rutas internas bloqueado por el API Gateway"`.
- Repetir con `User Service` → `GET /api/v1/users/internal/{id}` → también **403**.
- **Conclusión para el docente:** aunque el endpoint aparezca en Swagger, el Gateway lo bloquea antes
  de tocar el microservicio; no se puede alcanzar desde fuera.

### 7. Ejemplo de prueba en consola
```bash
# ID real del admin para la prueba directa
ADMIN_ID=$(docker exec -T users-postgres psql -U user_app -d user_db -tAc \
  "SELECT id FROM public.users WHERE username='admin';")
echo "ADMIN_ID=$ADMIN_ID"

# 1) Vía Gateway: bloqueado siempre
curl -s -o /dev/null -w 'gateway_internal=%{http_code}\n' \
  "http://localhost:3000/api/v1/users/internal/$ADMIN_ID"

# 2) Directo al microservicio SIN clave: 401
curl -s -o /dev/null -w 'directo_sin_key=%{http_code}\n' \
  "http://localhost:3001/api/v1/users/internal/$ADMIN_ID"

# 3) Directo con clave incorrecta: 401
curl -s -o /dev/null -w 'directo_key_mala=%{http_code}\n' \
  -H 'x-internal-key: clave-invalida' \
  "http://localhost:3001/api/v1/users/internal/$ADMIN_ID"

# 4) Directo con clave correcta: 200
curl -s -o /dev/null -w 'directo_key_ok=%{http_code}\n' \
  -H 'x-internal-key: SecureShopInternalApiKey2026Validacion!' \
  "http://localhost:3001/api/v1/users/internal/$ADMIN_ID"
```

**Salida esperada:**
```
gateway_internal=403
directo_sin_key=401
directo_key_mala=401
directo_key_ok=200
```

---

<a id="cwe-285"></a>
## 3. T — CWE-285: Improper Authorization

### 1. Identificador CWE y categoría STRIDE
**T — CWE-285: Improper Authorization** (manipulación de información de productos).

### 2. Amenaza y escenario de ataque
Un usuario modifica la solicitud HTTP para alterar el precio o los datos de un producto **sin contar
con permisos administrativos**. Ejemplo: un `CLIENTE` autenticado intenta
`POST /api/v1/products` o `PATCH /api/v1/products/:id` para cambiar el precio.

### 3. Mitigación implementada en SecureShop
- `POST`, `PATCH` y `DELETE` de productos exigen `@Roles('OPERADOR')`.
- `RolesGuard` global compara los roles del usuario autenticado y lanza **403** si no coincide.
- `CreateProductDto` valida y sanea: nombre 1-150, precio positivo con 2 decimales, stock entero ≥ 0,
  `categoryId` UUID v4; `UpdateProductDto` reutiliza esas reglas (sin `categoryId`).
- Cada escritura deja rastro en `product_audit_logs` (ver CWE-223).

> **Honestidad técnica:** el informe habla de “rol de administrador”. En este RBAC el rol que
> administra el catálogo es **`OPERADOR`**; `ADMIN` se reserva para usuarios/roles. Es una decisión de
> mínimo privilegio y debe explicarse así: `CLIENTE` y `ADMIN` reciben **403** al escribir productos.

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-products/src/products/products.controller.ts:69-84,186-202,204-219` — `@Roles('OPERADOR')`.
- `ms-products/src/auth/guards/roles.guard.ts:21-60` — comparación de roles y 403.
- `ms-products/src/products/dto/create-product.dto.ts:27-56` — validación y sanitización.
- `ms-products/src/app.module.ts:82-108` — `RolesGuard` global.

### 5. Fragmento de código real
```ts
// ms-products/src/products/products.controller.ts:69-84
@Post()
@Roles('OPERADOR')
@Throttle({
  default: {
    limit: 20,
    ttl: 60_000,
  },
})
create(
  @Body()
  dto: CreateProductDto,
  @CurrentUser() user: AuthenticatedUser,
  @Req() request: RequestWithId,
) {
  return this.productsService.create(dto, user.userId, request.requestId);
}
```

```ts
// ms-products/src/auth/guards/roles.guard.ts:50-60
const currentRoles = new Set(
  (user.roles ?? []).map((role) => role.toUpperCase()),
);

const authorized = requiredRoles.some((requiredRole) =>
  currentRoles.has(requiredRole.toUpperCase()),
);

if (!authorized) {
  throw new ForbiddenException('No posee los roles requeridos');
}
```

```ts
// ms-products/src/products/dto/create-product.dto.ts:28-49
@Transform(sanitizeText)
@IsString()
@Length(1, 150)
nombre!: string;

@IsOptional()
@Transform(sanitizeText)
@IsString()
@MaxLength(2000)
descripcion?: string | null;

@IsNumber({
  maxDecimalPlaces: 2,
})
@IsPositive()
precio!: number;

@IsNumber({
  maxDecimalPlaces: 0,
})
@Min(0)
stock!: number;
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `Product Service (ms-products)`.
- **Obtener `categoryId`:** `GET /api/v1/products` → copiar `data[0].category.id` (o `GET /api/v1/categories`).
- **Caso A (CLIENTE):** Authorize con `nataly` → `POST /api/v1/products` con el body de abajo
  → **403** `"No posee los roles requeridos"`.
- **Caso B (ADMIN):** Authorize con `admin` → mismo `POST` → **403** (ADMIN no es OPERADOR).
- **Caso C (OPERADOR):** Authorize con `operador` → mismo `POST` → **201 Created**.
- **Body listo para copiar/pegar** (reemplazar `<CATEGORY_ID>`):
  ```json
  {
    "nombre": "Producto Defensa",
    "descripcion": "Creado durante la defensa",
    "precio": 10.50,
    "stock": 5,
    "categoryId": "<CATEGORY_ID>"
  }
  ```
- **Prueba de precio alterado:** como `nataly`, `PATCH /api/v1/products/<id>` con
  `{"precio":0.01}` → **403** (rol); como `operador` con `{"precio":0.01}` → **400** por `@IsPositive()`.

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
login() { curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d "{\"identifier\":\"$1\",\"password\":\"$2\"}" | jq -r '.accessToken'; }

NATALY=$(login nataly 'ClienteSeguro2026!')
ADMIN=$(login admin 'AdminSeguro2026!')
OPERADOR=$(login operador 'OperadorSeguro2026!')

CATEGORY_ID=$(curl -s "$BASE/products" -H "Authorization: Bearer $OPERADOR" \
  | jq -r '.data[0].category.id')
echo "CATEGORY_ID=$CATEGORY_ID"

BODY='{"nombre":"Producto Defensa","descripcion":"Creado durante la defensa","precio":10.50,"stock":5,"categoryId":"'"$CATEGORY_ID"'"}'

echo -n "cliente  -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/products" \
  -H "Authorization: Bearer $NATALY" -H 'Content-Type: application/json' -d "$BODY"
echo -n "admin    -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/products" \
  -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "$BODY"
echo -n "operador -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/products" \
  -H "Authorization: Bearer $OPERADOR" -H 'Content-Type: application/json' -d "$BODY"
```

**Salida esperada:**
```
cliente  -> 403
admin    -> 403
operador -> 201
```

---

<a id="cwe-20"></a>
## 4. T — CWE-20: Improper Input Validation

### 1. Identificador CWE y categoría STRIDE
**T — CWE-20: Improper Input Validation** (manipulación de pedidos).

### 2. Amenaza y escenario de ataque
Un atacante modifica los parámetros de la solicitud para alterar el identificador del usuario, los
productos, las cantidades o el precio de un pedido antes de que lo procese `ms-orders`. Ejemplo:
enviar `userId`, `precio: 0.01`, `cantidad: -5` o un `productId` inexistente en
`POST /api/v1/orders`.

### 3. Mitigación implementada en SecureShop
- `ValidationPipe` global con **`whitelist: true`**, **`forbidNonWhitelisted: true`**,
  **`forbidUnknownValues: true`** y `transform: true`.
- `CreateOrderDto` **solo** acepta `items`; cualquier `userId`, `precio`, `total` o `estado` enviado
  por el cliente produce **400**. Cada ítem exige `productId` UUID v4 y `cantidad` entero entre 1 y 100;
  el array tiene mínimo 1 y máximo 50 elementos.
- El servidor **agrupa ítems duplicados** y **recalcula precios y totales desde `ms-products`**; el
  cliente nunca fija el precio.
- Los triggers PL/pgSQL de `order_db` validan usuario/producto/stock vía `postgres_fdw` usando
  **`EXECUTE ... USING`** (consultas parametrizadas, sin concatenar valores).
- Restricciones `CHECK` en base: `cantidad > 0`, `precio_unitario > 0`, `subtotal > 0`, `total >= 0`.

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-orders/src/main.ts:59-71` — `ValidationPipe` global.
- `ms-orders/src/orders/dto/create-order.dto.ts:14-38` — contrato estricto.
- `ms-orders/src/orders/orders.service.ts:115-156,169-210` — agrupación, recálculo, transacción y reserva.
- `ms-orders/src/integrations/internal-clients.service.ts:114-143` — precio real desde `ms-products`.
- `database/orders-init/02-fdw-and-triggers.sql:64-74,103-114` — triggers parametrizados.
- `database/orders-init/01-schema-orders.sql:30-36` — restricciones `CHECK`.

### 5. Fragmento de código real
```ts
// ms-orders/src/orders/dto/create-order.dto.ts:14-38
export class CreateOrderItemDto {
  @IsUUID('4')
  productId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  cantidad!: number;
}

export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({
    each: true,
  })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];
}
```

```ts
// ms-orders/src/orders/orders.service.ts:127-156
for (const [productId, cantidad] of grouped) {
  const product = await this.clients.getProductDetails(
    productId,
    requestId,
  );

  if (product.estado === false) {
    throw new BadRequestException(`Producto ${productId} no disponible`);
  }

  if (product.stock < cantidad) {
    throw new ConflictException(
      'Stock insuficiente para uno o más productos',
    );
  }

  const precioCents = toCents(product.precio);
  const subtotalCents = precioCents * cantidad;

  totalCents += subtotalCents;

  pricedItems.push({
    productId,
    cantidad,
    precioUnitario: formatCents(precioCents),
    subtotal: formatCents(subtotalCents),
  });
}

const total = formatCents(totalCents);
```

```sql
-- database/orders-init/02-fdw-and-triggers.sql:103-114
EXECUTE '
  SELECT
    TRUE,
    (p.stock >= $2)
  FROM public.fdw_products p
  WHERE p.id = $1
    AND p.estado = TRUE
    AND p.fecha_eliminacion IS NULL
  LIMIT 1
'
INTO v_producto_activo, v_stock_suficiente
USING NEW.product_id, NEW.cantidad;
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `Order Service (ms-orders)`.
- **Autenticación:** `nataly` (rol `CLIENTE`).
- **Obtener productId:** `Product Service` → `GET /api/v1/products` → copiar `data[0].id`.
- **Caso válido:** `POST /api/v1/orders`
  ```json
  {"items":[{"productId":"<PRODUCT_ID>","cantidad":1}]}
  ```
  Esperado: **201 Created** con `estado: "PENDIENTE"` y total calculado por el servidor.
- **Caso precio manipulado:** mismo body más `"precio":0.01` → **400** (`forbidNonWhitelisted`).
- **Caso identidad manipulada:** agregar `"userId":"<otro-uuid>"` → **400**.
- **Caso cantidad inválida:** `{"items":[{"productId":"<PRODUCT_ID>","cantidad":0}]}` → **400**.
- **Caso stock/cantidad excesiva:** `cantidad: 101` → **400** (`@Max(100)`).
- **Caso array vacío:** `{"items":[]}` → **400** (`@ArrayMinSize(1)`).

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
NATALY=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"identifier":"nataly","password":"ClienteSeguro2026!"}' | jq -r '.accessToken')
PID=$(curl -s "$BASE/products" -H "Authorization: Bearer $NATALY" | jq -r '.data[0].id')
echo "PRODUCT_ID=$PID"

echo -n "orden_valida      -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/orders" \
  -H "Authorization: Bearer $NATALY" -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"'"$PID"'","cantidad":1}]}'

echo -n "precio_manipulado -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/orders" \
  -H "Authorization: Bearer $NATALY" -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"'"$PID"'","cantidad":1,"precio":0.01}]}'

echo -n "userId_manipulado -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/orders" \
  -H "Authorization: Bearer $NATALY" -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"'"$PID"'","cantidad":1}],"userId":"00000000-0000-4000-8000-000000000999"}'

echo -n "cantidad_cero     -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/orders" \
  -H "Authorization: Bearer $NATALY" -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"'"$PID"'","cantidad":0}]}'

# Trigger FDW: rechazo a nivel de motor (usuario inexistente)
docker exec -T orders-postgres psql -U order_app -d order_db -c \
  "INSERT INTO public.orders (user_id, estado, total) VALUES ('00000000-0000-4000-8000-000000000999','PENDIENTE',100);"
```

**Salida esperada:**
```
orden_valida      -> 201
precio_manipulado -> 400
userId_manipulado -> 400
cantidad_cero     -> 400
ERROR:  INTEGRIDAD_BD_VIOLADA: El usuario 00000000-0000-4000-8000-000000000999 no existe o está inactivo en user_db (CWE-20/CWE-284)
```

---

<a id="cwe-778"></a>
## 5. R — CWE-778: Insufficient Logging

### 1. Identificador CWE y categoría STRIDE
**R — CWE-778: Insufficient Logging** (repudio de creación de pedidos).

### 2. Amenaza y escenario de ataque
Un usuario niega haber creado un pedido y el sistema no dispone de registros suficientes para
comprobar quién realizó la operación. Sin evidencia, no hay forma de resolver la disputa ni atribuir
responsabilidad.

### 3. Mitigación implementada en SecureShop
- Tabla **`order_audit_logs`** con `order_id`, `actor_user_id`, `accion`, `estado_anterior`,
  `estado_nuevo`, `request_id` y `fecha_evento` (`TIMESTAMPTZ`).
- El `actor_user_id` **sale del JWT** (`user.userId`), no del body; el `request_id` proviene de
  `X-Request-Id`, propagado por el Gateway y el middleware de `ms-orders`.
- La creación registra `accion='ORDEN_CREADA'`, `estado_anterior=NULL`, `estado_nuevo='PENDIENTE'`
  dentro de la **misma transacción** que guarda la orden.

> **Honestidad técnica:** “append-only” aquí significa que **no existe ningún endpoint** para
> modificar o borrar auditoría. La tabla no tiene triggers/REVOKE que impidan un `UPDATE/DELETE`
> directo por un administrador de base de datos; para endurecerlo se recomendaría `REVOKE UPDATE,
> DELETE` y/o un trigger que bloquee modificaciones. La app no expone esa vía.

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-orders/src/orders/entities/order-audit-log.entity.ts:9-66` — modelo de auditoría.
- `ms-orders/src/orders/orders.service.ts:61-77,190-197` — `recordAudit` y registro `ORDEN_CREADA`.
- `database/orders-init/01-schema-orders.sql:44-57` — tabla e índice.
- `api-gateway/src/common/middleware/request-id.middleware.ts:17-27` — generación/propagación de `X-Request-Id`.

### 5. Fragmento de código real
```ts
// ms-orders/src/orders/entities/order-audit-log.entity.ts:9-67
@Entity({
  name: 'order_audit_logs',
})
@Index('idx_order_audit_logs_order_id', ['orderId'])
export class OrderAuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId!: string;

  @Column({ name: 'actor_user_id', type: 'uuid' })
  actorUserId!: string;

  @Column({ type: 'varchar', length: 50 })
  accion!: string;

  @Column({ name: 'estado_anterior', type: 'varchar', length: 20, nullable: true })
  estadoAnterior!: string | null;

  @Column({ name: 'estado_nuevo', type: 'varchar', length: 20, nullable: true })
  estadoNuevo!: string | null;

  @Column({ name: 'request_id', type: 'varchar', length: 100, nullable: true })
  requestId!: string | null;

  @CreateDateColumn({ name: 'fecha_evento', type: 'timestamptz' })
  fechaEvento!: Date;
}
```

```ts
// ms-orders/src/orders/orders.service.ts:190-197
await this.recordAudit(manager, {
  orderId: saved.id,
  actorUserId: user.userId,
  accion: 'ORDEN_CREADA',
  estadoAnterior: null,
  estadoNuevo: 'PENDIENTE',
  requestId,
});
```

```sql
-- database/orders-init/01-schema-orders.sql:45-54
CREATE TABLE IF NOT EXISTS public.order_audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL,
  actor_user_id UUID NOT NULL,
  accion VARCHAR(50) NOT NULL,
  estado_anterior VARCHAR(20),
  estado_nuevo VARCHAR(20),
  request_id VARCHAR(100),
  fecha_evento TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `Order Service (ms-orders)`.
- **Autenticación:** `nataly`.
- **Endpoint:** `POST /api/v1/orders` con `{"items":[{"productId":"<PRODUCT_ID>","cantidad":1}]}`
  → **201 Created**.
- **Observación:** en la respuesta HTTP aparece el header `X-Request-Id`; ese valor queda en
  `order_audit_logs.request_id` junto con el `actor_user_id` de `nataly`.
- **Verificación:** no se hace en Swagger (no hay endpoint de auditoría); se demuestra en consola
  con la consulta SQL del bloque 7.

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
NATALY=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"identifier":"nataly","password":"ClienteSeguro2026!"}' | jq -r '.accessToken')
PID=$(curl -s "$BASE/products" -H "Authorization: Bearer $NATALY" | jq -r '.data[0].id')

# Crear orden mostrando el X-Request-Id de la respuesta
curl -s -D - -o /tmp/order.json -X POST "$BASE/orders" \
  -H "Authorization: Bearer $NATALY" -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"'"$PID"'","cantidad":1}]}' | grep -i '^x-request-id'

# Consultar la bitácora (order_db)
docker exec -T orders-postgres psql -U order_app -d order_db -c \
  "SELECT order_id, actor_user_id, accion, estado_anterior, estado_nuevo, request_id, fecha_evento
   FROM public.order_audit_logs ORDER BY fecha_evento DESC LIMIT 5;"

# Solo pedidos de nataly para contrastar el actor_user_id
docker exec -T users-postgres psql -U user_app -d user_db -c \
  "SELECT id, username FROM public.users WHERE username='nataly';"
```

**Salida esperada:**
```
x-request-id: 3f2c9a1e-...
 order_id | actor_user_id |    accion     | estado_anterior | estado_nuevo | request_id | fecha_evento
----------+---------------+--------------+-----------------+--------------+------------+--------------
 <uuid>   | <id_nataly>   | ORDEN_CREADA |                 | PENDIENTE    | 3f2c9a1e-… | 2026-12-10 …
```

---

<a id="cwe-223"></a>
## 6. R — CWE-223: Omission of Security-relevant Information

### 1. Identificador CWE y categoría STRIDE
**R — CWE-223: Omission of Security-relevant Information** (repudio de modificaciones administrativas).

### 2. Amenaza y escenario de ataque
Un administrador niega haber actualizado la información de un producto o haber asignado/revocado un
rol, aprovechando que el sistema no guarda el **valor anterior**, el **valor nuevo** o el **actor**.

### 3. Mitigación implementada en SecureShop
- **`product_audit_logs`**: registra `product_id`, `actor_user_id`, `accion`
  (`CREATE`/`UPDATE`/`DELETE`/`STOCK_RESERVE`), `precio_anterior`, `precio_nuevo`,
  `stock_anterior`, `stock_nuevo`, `request_id` y `fecha_evento`.
- **`role_audit_logs`**: registra `actor_user_id`, `target_user_id`, `role_id`,
  `accion` (`ASSIGN`/`REVOKE`) y `request_id`, **dentro de la misma transacción** que el cambio de rol
  (si la auditoría falla, el cambio se revierte: fail-closed).
- El actor proviene del JWT (`@CurrentUser()`), no de un campo del body.
- Restricciones `CHECK` limitan las acciones válidas.

> **Honestidad técnica:** la auditoría de **roles sí es transaccional/fail-closed**. La auditoría de
> **productos** se escribe inmediatamente después de `save` pero **no dentro de la misma transacción**
> que la modificación; si el proceso muriera entre ambos pasos existiría una ventana. Es una mejora
> pendiente recomendada (envolver `save` + `recordAudit` en `dataSource.transaction`).

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-products/src/products/entities/product-audit-log.entity.ts:16-94`.
- `ms-products/src/products/products.service.ts:46-66,186-195`.
- `ms-users/src/user-roles/entities/role-audit-log.entity.ts:12-67`.
- `ms-users/src/user-roles/user-roles.service.ts:58-78,108-128,159-176`.
- `ms-users/src/user-roles/user-roles.controller.ts:30-45,61-91`.

### 5. Fragmento de código real
```ts
// ms-products/src/products/products.service.ts:186-195
await this.recordAudit({
  productId: saved.id,
  actorUserId,
  accion: 'UPDATE',
  precioAnterior,
  precioNuevo: saved.precio,
  stockAnterior,
  stockNuevo: saved.stock,
  requestId,
});
```

```ts
// ms-users/src/user-roles/user-roles.service.ts:58-78
/*
 * Auditoría append-only dentro de la misma transacción que el
 * cambio de rol: si el registro de auditoría falla, el cambio
 * también se revierte (fail-closed, CWE-223).
 */
private async recordAudit(
  manager: EntityManager,
  input: RoleAuditInput,
): Promise<void> {
  const repository = manager.getRepository(RoleAuditLog);

  await repository.save(
    repository.create({
      actorUserId: input.actorUserId,
      targetUserId: input.targetUserId,
      roleId: input.roleId,
      accion: input.accion,
      requestId: input.requestId ?? null,
    }),
  );
}
```

```ts
// ms-users/src/user-roles/user-roles.service.ts:108-120
try {
  return await this.dataSource.transaction(async (manager) => {
    const saved = await manager.save(relation);

    await this.recordAudit(manager, {
      actorUserId,
      targetUserId: dto.userId,
      roleId: dto.roleId,
      accion: 'ASSIGN',
      requestId,
    });

    return saved;
  });
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
**Parte A — modificación de producto (`Product Service`):**
- Authorize con `operador`.
- `PATCH /api/v1/products/<PRODUCT_ID>`
  ```json
  {"precio": 123.45, "stock": 7}
  ```
  Esperado: **200 OK** con los nuevos valores.
- El registro queda en `product_audit_logs` con `precio_anterior`, `precio_nuevo`,
  `stock_anterior`, `stock_nuevo` y el id de `operador`.

**Parte B — asignación/revocación de rol (`User Service`):**
- Authorize con `admin`.
- Obtener ids con `GET /api/v1/roles` (rol `CLIENTE`) y `GET /api/v1/users` (usuario destino).
- `POST /api/v1/user-roles`
  ```json
  {"userId":"<USER_ID>","roleId":"<ROLE_ID>"}
  ```
  Esperado: **201 Created** y fila `ASSIGN` en `role_audit_logs`.
- `DELETE /api/v1/user-roles/<USER_ID>/<ROLE_ID>` → **204 No Content** y fila `REVOKE`.

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
ADMIN=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"identifier":"admin","password":"AdminSeguro2026!"}' | jq -r '.accessToken')
OPERADOR=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"identifier":"operador","password":"OperadorSeguro2026!"}' | jq -r '.accessToken')
PID=$(curl -s "$BASE/products" -H "Authorization: Bearer $OPERADOR" | jq -r '.data[0].id')

# Modificación de producto (dispara product_audit_logs)
curl -s -o /dev/null -w 'patch_producto=%{http_code}\n' -X PATCH "$BASE/products/$PID" \
  -H "Authorization: Bearer $OPERADOR" -H 'Content-Type: application/json' \
  -d '{"precio":123.45,"stock":7}'

# Asignación y revocación de rol (dispara role_audit_logs)
USER_ID=$(curl -s "$BASE/users?limit=1" -H "Authorization: Bearer $ADMIN" | jq -r '.data[0].id')
CLIENTE_ID=$(curl -s "$BASE/roles?limit=100" -H "Authorization: Bearer $ADMIN" \
  | jq -r '.data[] | select(.rol=="CLIENTE") | .id')
curl -s -o /dev/null -w 'assign=%{http_code}\n' -X POST "$BASE/user-roles" \
  -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' \
  -d '{"userId":"'"$USER_ID"'","roleId":"'"$CLIENTE_ID"'"}'
curl -s -o /dev/null -w 'revoke=%{http_code}\n' -X DELETE \
  "$BASE/user-roles/$USER_ID/$CLIENTE_ID" -H "Authorization: Bearer $ADMIN"

# Evidencias de auditoría
docker exec -T products-postgres psql -U product_app -d product_db -c \
  "SELECT product_id, actor_user_id, accion, precio_anterior, precio_nuevo, stock_anterior, stock_nuevo, request_id, fecha_evento
   FROM public.product_audit_logs ORDER BY fecha_evento DESC LIMIT 5;"

docker exec -T users-postgres psql -U user_app -d user_db -c \
  "SELECT ral.accion, au.username AS actor, tu.username AS target, r.rol, ral.request_id, ral.fecha_evento
   FROM public.role_audit_logs ral
   LEFT JOIN public.users au ON au.id = ral.actor_user_id
   LEFT JOIN public.users tu ON tu.id = ral.target_user_id
   LEFT JOIN public.roles r ON r.id = ral.role_id
   ORDER BY ral.fecha_evento DESC;"
```

**Salida esperada:**
```
patch_producto=200
assign=201
revoke=204
 accion | actor   | target  |  rol    | request_id | fecha_evento
--------+---------+---------+---------+------------+--------------
 REVOKE | admin   | nataly  | CLIENTE | …          | 2026-12-10 …
 ASSIGN | admin   | nataly  | CLIENTE | …          | 2026-12-10 …
```

---

<a id="cwe-200"></a>
## 7. I — CWE-200: Exposure of Sensitive Information to an Unauthorized Actor

### 1. Identificador CWE y categoría STRIDE
**I — CWE-200: Exposure of Sensitive Information to an Unauthorized Actor** (exposición de
información de usuarios).

### 2. Amenaza y escenario de ataque
Un usuario consulta el `User Service` y obtiene datos personales de otras cuentas, o recibe el hash de
contraseña y trazas internas, debido a controles de acceso o de serialización insuficientes.

### 3. Mitigación implementada en SecureShop
- `passwordHash` tiene **`@Exclude()`** y **`select: false`**; además
  `ClassSerializerInterceptor` global elimina campos excluidos de cualquier respuesta.
- `/users/me` y `/users/me` PATCH trabajan con el `userId` del JWT, nunca con un id del cliente.
- `GET /users` y `GET /users/:id` exigen rol `ADMIN`/`OPERADOR`; un `CLIENTE` recibe **403**.
- `GET /users/me` y `getProfile()` seleccionan **solo** campos públicos (sin password, sin tokenVersion).
- `GET /users/internal/:id` devuelve un subconjunto mínimo y exige `x-internal-key`.
- `AllExceptionsFilter` responde con `{statusCode, message, timestamp, path, requestId}` y **oculta el
  stack trace**; el detalle solo se escribe en el log del servidor.

> **Honestidad técnica:** `ADMIN`/`OPERADOR` sí pueden listar datos personales de usuarios por diseño
> operativo. Lo que se garantiza es que **`CLIENTE` no puede hacerlo** y que **nunca** se expone el
> hash de contraseña ni trazas internas al cliente HTTP.

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-users/src/users/entities/user.entity.ts:82-92` — `@Exclude()` + `select: false`.
- `ms-users/src/main.ts:67-72` — `ClassSerializerInterceptor` + `AllExceptionsFilter`.
- `ms-users/src/common/filters/all-exceptions/all-exceptions.filter.ts:33,53-66`.
- `ms-users/src/users/users.controller.ts:58-65,76-84,86-103`.
- `ms-users/src/users/users.service.ts:99-108,132-154`.

### 5. Fragmento de código real
```ts
// ms-users/src/users/entities/user.entity.ts:82-92
@Column({ type: 'text', nullable: true, select: false })
avatar!: string | null;

@Exclude()
@Column({
  name: 'password',
  type: 'varchar',
  length: 255,
  select: false,
})
passwordHash!: string;
```

```ts
// ms-users/src/main.ts:67-72
/*
 * Defensa adicional para campos @Exclude().
 */
app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
app.useGlobalFilters(new AllExceptionsFilter());
```

```ts
// ms-users/src/common/filters/all-exceptions/all-exceptions.filter.ts:33,53-66
let message: string | string[] = 'Internal server error';
...
if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
  this.logger.error(
    `${request.method} ${request.url}`,
    exception instanceof Error ? exception.stack : undefined,
  );
}

response.status(status).json({
  statusCode: status,
  message,
  timestamp: new Date().toISOString(),
  path: request.url,
  requestId: request.requestId,
});
```

```ts
// ms-users/src/users/users.service.ts:99-108
async getProfile(id: string) {
  const user = await this.usersRepository.createQueryBuilder('usuario')
    .select(['usuario.username', 'usuario.nombres', 'usuario.apellidos', 'usuario.email',
      'usuario.telefono', 'usuario.fechaNacimiento', 'usuario.avatar'])
    .where('usuario.id = :id AND usuario.estado = TRUE', { id })
    .getOne();
  if (!user) throw new NotFoundException('Usuario no encontrado');
  const { username, nombres, apellidos, email, telefono, fechaNacimiento, avatar } = user;
  return { username, nombres, apellidos, email, telefono, fechaNacimiento, avatar };
}
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `User Service (ms-users)`.
- **Caso A (CLIENTE no puede listar):** Authorize con `nataly` → `GET /api/v1/users` → **403**.
- **Caso B (perfil propio sin datos sensibles):** con `nataly` → `GET /api/v1/users/me` → **200**;
  verificar que **no** aparecen `passwordHash`, `tokenVersion` ni `fechaEliminacion`.
- **Caso C (ADMIN lista):** Authorize con `admin` → `GET /api/v1/users?limit=1` → **200**; revisar
  que `data[0]` no contiene `passwordHash`.
- **Caso D (error sin stack):** con `admin` → `GET /api/v1/users/00000000-0000-4000-8000-000000000999`
  → **404** con JSON limpio, sin traza.

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
NATALY=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"identifier":"nataly","password":"ClienteSeguro2026!"}' | jq -r '.accessToken')
ADMIN=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"identifier":"admin","password":"AdminSeguro2026!"}' | jq -r '.accessToken')

# CLIENTE intenta listar usuarios
curl -s -o /dev/null -w 'cliente_lista_users=%{http_code}\n' "$BASE/users" \
  -H "Authorization: Bearer $NATALY"

# Perfil propio: comprobar que NO aparece passwordHash
curl -s "$BASE/users/me" -H "Authorization: Bearer $NATALY" | tee /tmp/me.json | jq
grep -q 'passwordHash' /tmp/me.json && echo 'FUGA: passwordHash' || echo 'OK: sin passwordHash'

# ADMIN lista un usuario: sin hash de contraseña
curl -s "$BASE/users?limit=1" -H "Authorization: Bearer $ADMIN" | jq '.data[0]'

# Error sin stack trace
curl -s "$BASE/users/00000000-0000-4000-8000-000000000999" \
  -H "Authorization: Bearer $ADMIN" | jq
```

**Salida esperada:**
```
cliente_lista_users=403
OK: sin passwordHash
{ "id": "...", "username": "admin", ..., "userRoles": [...] }   # sin passwordHash
{ "statusCode": 404, "message": "Usuario no encontrado", "timestamp": "...", "path": "...", "requestId": "..." }
```

---

<a id="cwe-639"></a>
## 8. I — CWE-639: Authorization Bypass Through User-Controlled Key

### 1. Identificador CWE y categoría STRIDE
**I — CWE-639: Authorization Bypass Through User-Controlled Key** (exposición de información de pedidos).

### 2. Amenaza y escenario de ataque
Un usuario modifica el identificador (`:id`) de una solicitud para consultar pedidos de otras cuentas.
Ejemplo: `GET /api/v1/orders/<id-de-otro-usuario>` con el token de un `CLIENTE` que no es dueño.

### 3. Mitigación implementada en SecureShop
- En `findOne`, si el usuario **no** es `OPERADOR`, se exige `order.userId === user.userId`; de lo
  contrario se lanza **403**.
- El `userId` se toma del **JWT**, nunca de la URL ni del body.
- En `findAll`, un `CLIENTE` solo ve sus propios pedidos (`where: { userId: user.userId }`); un
  `OPERADOR` puede ver todos.
- El endpoint exige rol `CLIENTE` u `OPERADOR`.

> **Honestidad técnica:** la respuesta es **403** (no 404), por lo que se protege la confidencialidad
> del pedido, pero se revela que el recurso existe. Endurecimiento recomendado: devolver **404** para
> no filtrar existencia. No se expone ningún dato del pedido ajeno.

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-orders/src/orders/orders.service.ts:258-277` — ownership en `findOne`.
- `ms-orders/src/orders/orders.service.ts:230-256` — filtrado por propietario en `findAll`.
- `ms-orders/src/orders/orders.controller.ts:135-148` — roles y paso del usuario autenticado.

### 5. Fragmento de código real
```ts
// ms-orders/src/orders/orders.service.ts:258-277
async findOne(id: string, user: AuthenticatedUser): Promise<Order> {
  const order = await this.orderRepository.findOne({
    where: {
      id,
    },
    relations: {
      items: true,
    },
  });

  if (!order) {
    throw new NotFoundException('Orden no encontrada');
  }

  if (!hasRole(user, 'OPERADOR') && order.userId !== user.userId) {
    throw new ForbiddenException('No tiene acceso a esta orden');
  }

  return order;
}
```

```ts
// ms-orders/src/orders/orders.service.ts:230-245
async findAll(user: AuthenticatedUser, pagination: PaginationQueryDto) {
  const { page, limit } = pagination;

  const isOperador = hasRole(user, 'OPERADOR');

  const [data, total] = await this.orderRepository.findAndCount({
    where: isOperador ? {} : { userId: user.userId },
    relations: {
      items: true,
    },
    order: {
      fechaCreacion: 'DESC',
    },
    skip: (page - 1) * limit,
    take: limit,
  });
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `Order Service (ms-orders)`.
- **Paso 1 (dueño):** con `nataly`, `POST /api/v1/orders` con
  `{"items":[{"productId":"<PRODUCT_ID>","cantidad":1}]}` → **201**; anotar el `id` del pedido.
- **Paso 2 (crear otro cliente):** en `User Service`, con `admin`, `POST /api/v1/users`:
  ```json
  {
    "cedula":"1700000009",
    "nombres":"Cliente",
    "apellidos":"Ajeno",
    "fechaNacimiento":"2000-01-01",
    "email":"cliente2@secureshop.ec",
    "telefono":"0990000009",
    "roleId":"<ROLE_ID_CLIENTE>"
  }
  ```
  Esperado: **201** (contraseña inicial = `1700000009`).
- **Paso 3 (intruso):** login con
  `{"identifier":"cliente2@secureshop.ec","password":"1700000009"}` → Authorize.
- **Paso 4 (ataque):** `GET /api/v1/orders/<id-de-nataly>` → **403**
  `"No tiene acceso a esta orden"`.
- **Paso 5 (control positivo):** login con `operador` → `GET /api/v1/orders/<id-de-nataly>` → **200**
  (rol autorizado para supervisión).

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
login() { curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d "{\"identifier\":\"$1\",\"password\":\"$2\"}" | jq -r '.accessToken'; }

ADMIN=$(login admin 'AdminSeguro2026!')
NATALY=$(login nataly 'ClienteSeguro2026!')
OPERADOR=$(login operador 'OperadorSeguro2026!')

PID=$(curl -s "$BASE/products" -H "Authorization: Bearer $NATALY" | jq -r '.data[0].id')
NATALY_ORDER=$(curl -s -X POST "$BASE/orders" -H "Authorization: Bearer $NATALY" \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"'"$PID"'","cantidad":1}]}' | jq -r '.id')
echo "NATALY_ORDER=$NATALY_ORDER"

# Crear un segundo CLIENTE
CLIENTE_ROLE=$(curl -s "$BASE/roles?limit=100" -H "Authorization: Bearer $ADMIN" \
  | jq -r '.data[] | select(.rol=="CLIENTE") | .id')
curl -s -o /dev/null -w 'crear_cliente2=%{http_code}\n' -X POST "$BASE/users" \
  -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' \
  -d '{"cedula":"1700000009","nombres":"Cliente","apellidos":"Ajeno","fechaNacimiento":"2000-01-01","email":"cliente2@secureshop.ec","telefono":"0990000009","roleId":"'"$CLIENTE_ROLE"'"}'

CLIENTE2=$(login cliente2@secureshop.ec '1700000009')

echo -n "cliente2_lee_orden_ajena -> "; curl -s -o /dev/null -w '%{http_code}\n' \
  "$BASE/orders/$NATALY_ORDER" -H "Authorization: Bearer $CLIENTE2"

echo -n "operador_lee_orden       -> "; curl -s -o /dev/null -w '%{http_code}\n' \
  "$BASE/orders/$NATALY_ORDER" -H "Authorization: Bearer $OPERADOR"
```

**Salida esperada:**
```
crear_cliente2=201
cliente2_lee_orden_ajena -> 403
operador_lee_orden       -> 200
```

---

<a id="cwe-770"></a>
## 9. D — CWE-770: Allocation of Resources Without Limits or Throttling

### 1. Identificador CWE y categoría STRIDE
**D — CWE-770: Allocation of Resources Without Limits or Throttling** (saturación del API Gateway).

### 2. Amenaza y escenario de ataque
Un atacante envía una cantidad excesiva de solicitudes HTTP al Gateway para agotar sus recursos y
dejar sin servicio a los usuarios legítimos. El login es un objetivo típico (fuerza bruta + consumo).

### 3. Mitigación implementada en SecureShop
- **Rate limiting perimetral** en el Gateway: **100 req/min** global por IP y **10 req/min** en
  `POST /api/v1/auth/login`, con respuesta **429** y header `Retry-After`.
- **`ThrottlerGuard`** global en los tres microservicios (100/min por defecto) y **5/min** específico
  en login de `ms-users`.
- **Límite de payload** en el Gateway: `express.json({ limit: '256kb' })` y `urlencoded`, con **413**
  si se excede.
- Trazabilidad y cabeceras de seguridad a nivel perimetral.

> **Honestidad técnica:** el limitador del Gateway es un `Map` **en memoria por instancia**
> (`rate-limit.middleware.ts`). No es distribuido: al reiniciar se reinicia el contador y con varias
> réplicas cada una tendría su propio límite. Para producción horizontal se recomendaría Redis
> (`@nestjs/throttler` con storage compartido).

### 4. Ruta(s) exacta(s) del archivo(s)
- `api-gateway/src/main.ts:20,86-117` — limiter global, login y payload `256kb`.
- `api-gateway/src/common/middleware/rate-limit.middleware.ts:36-73` — ventana fija y 429.
- `api-gateway/src/app.module.ts:25-45` — `ThrottlerModule`/`ThrottlerGuard`.
- `ms-users/src/auth/auth.controller.ts:27-32` — 5/min en login.
- `ms-users/src/app.module.ts:70-79,88-96` — throttler global.

### 5. Fragmento de código real
```ts
// api-gateway/src/main.ts:20,111-117
const PAYLOAD_LIMIT = '256kb';
...
app.use(json({ limit: PAYLOAD_LIMIT }));
app.use(
  urlencoded({
    limit: PAYLOAD_LIMIT,
    extended: true,
  }),
);
```

```ts
// api-gateway/src/common/middleware/rate-limit.middleware.ts:40-70
const key = `${options.name}:${ip}`;
const now = Date.now();
let bucket = store.get(key);

if (!bucket || bucket.resetAt <= now) {
  bucket = {
    count: 0,
    resetAt: now + options.windowMs,
  };
  store.set(key, bucket);
}

bucket.count += 1;

if (bucket.count > options.max) {
  res.setHeader(
    'Retry-After',
    String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))),
  );

  res.status(429).json({
    statusCode: 429,
    message: 'Too Many Requests',
    timestamp: new Date().toISOString(),
  });

  return;
}
```

```ts
// ms-users/src/auth/auth.controller.ts:27-32
@Throttle({
  default: {
    limit: 5,
    ttl: 60_000,
  },
})
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `User Service (ms-users)`.
- **Endpoint:** `POST /api/v1/auth/login` con credenciales incorrectas:
  ```json
  {"identifier":"admin","password":"mala"}
  ```
- **Repetir rápidamente 6-12 veces.**
- **Resultado esperado:** las primeras devuelven **401**; a partir de la 6.ª (límite `ms-users`) pasa a
  **429 Too Many Requests** (y el gateway corta en 10/min por su propio limiter).
- **Payload gigante:** enviar un JSON > 256 kb al Gateway → **413 Payload Too Large**.

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1

# 12 intentos de login fallidos seguidos
for i in $(seq 1 12); do
  curl -s -o /dev/null -w "intento$i=%{http_code}\n" -X POST "$BASE/auth/login" \
    -H 'Content-Type: application/json' \
    -d '{"identifier":"admin","password":"mala"}'
done

# Payload > 256kb (413)
python3 -c "import json;print(json.dumps({'identifier':'admin','password':'x'*300000}))" > /tmp/big.json
curl -s -o /dev/null -w 'payload_grande=%{http_code}\n' -X POST "$BASE/auth/login" \
  -H 'Content-Type: application/json' --data-binary @/tmp/big.json

# Ver el Retry-After cuando ya está limitado
curl -s -D - -o /dev/null -X POST "$BASE/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"admin","password":"mala"}' | grep -i '^retry-after'
```

**Salida esperada:**
```
intento1=401 ... intento5=401 intento6=429 ... intento12=429
payload_grande=413
retry-after: 55
```

> Tras esta prueba, espere ~60 s antes de volver a loguearse como `admin`, o use otro usuario.

---

<a id="cwe-400"></a>
## 10. D — CWE-400: Uncontrolled Resource Consumption

### 1. Identificador CWE y categoría STRIDE
**D — CWE-400: Uncontrolled Resource Consumption** (agotamiento de recursos en microservicios).

### 2. Amenaza y escenario de ataque
Un atacante envía solicitudes repetitivas o consultas excesivamente costosas a `ms-products` o
`ms-orders` (p. ej. pedir miles de registros por página, órdenes con cientos de ítems o dejar colgadas
las llamadas internas) para degradar el rendimiento o interrumpir el servicio.

### 3. Mitigación implementada en SecureShop
- **`PaginationQueryDto`** con `page ≥ 1` y **`limit` máximo 100** en los tres microservicios.
- `CreateOrderDto` con **`@ArrayMaxSize(50)`** y `cantidad` máximo 100.
- **Timeouts de clientes internos:** `AbortSignal.timeout(5000)` en todas las llamadas HTTP de
  `ms-orders` a `ms-users`/`ms-products`.
- Pool de conexiones acotado (`max: 10`, `connectionTimeoutMillis: 5000`, `idleTimeoutMillis: 30000`).
- Reserva de stock con **lock pesimista** (`pessimistic_write`) para evitar carreras.
- Límite perimetral de payload `256kb` (complementa a CWE-770).

> **Honestidad técnica:** el informe menciona “cuotas de CPU/RAM por contenedor”. El
> `docker-compose.yml` actual **no define** `cpus`/`mem_limit`; esa parte queda como recomendación de
> infraestructura. Lo implementado y demostrable es paginación obligatoria, topes de arrays,
> timeouts y pool acotado.

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-orders/src/common/dto/pagination-query.dto.ts:5-17` (idéntico en users/products).
- `ms-orders/src/orders/dto/create-order.dto.ts:31-38`.
- `ms-orders/src/integrations/internal-clients.service.ts:32,61-69`.
- `ms-orders/src/app.module.ts:59-63` y `ms-users/src/app.module.ts:62-66` — pool/timeouts.
- `ms-products/src/products/products.service.ts:250-258` — lock pesimista.

### 5. Fragmento de código real
```ts
// ms-orders/src/common/dto/pagination-query.dto.ts:5-17
export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}
```

```ts
// ms-orders/src/orders/dto/create-order.dto.ts:31-38
@IsArray()
@ArrayMinSize(1)
@ArrayMaxSize(50)
@ValidateNested({
  each: true,
})
@Type(() => CreateOrderItemDto)
items!: CreateOrderItemDto[];
```

```ts
// ms-orders/src/integrations/internal-clients.service.ts:32,61-69
const REQUEST_TIMEOUT_MS = 5000;
...
private async request(
  url: string,
  init: RequestInit,
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
```

```ts
// ms-products/src/products/products.service.ts:250-258
return this.dataSource.transaction(async (manager) => {
  const product = await manager.findOne(Product, {
    where: {
      id,
    },
    lock: {
      mode: 'pessimistic_write',
    },
  });
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
**Paginación (`Product Service` o `Order Service`):**
- `GET /api/v1/products?limit=100` → **200**.
- `GET /api/v1/products?limit=101` → **400** (`@Max(100)`).
- `GET /api/v1/products?limit=-1` → **400** (`@Min(1)`).
- `GET /api/v1/products?page=0` → **400**.

**Tamaño de orden (`Order Service`, `nataly`):**
- `POST /api/v1/orders` con 51 ítems → **400** (`@ArrayMaxSize(50)`).
- `POST /api/v1/orders` con `cantidad: 101` → **400** (`@Max(100)`).

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
TOKEN=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"identifier":"nataly","password":"ClienteSeguro2026!"}' | jq -r '.accessToken')

for q in 'limit=100' 'limit=101' 'limit=-1' 'page=0'; do
  printf '%-12s -> ' "$q"
  curl -s -o /dev/null -w '%{http_code}\n' "$BASE/products?$q" -H "Authorization: Bearer $TOKEN"
done

# Orden con 51 ítems (todos el mismo producto para disparar el tope del array)
PID=$(curl -s "$BASE/products" -H "Authorization: Bearer $TOKEN" | jq -r '.data[0].id')
ITEMS=$(python3 - "$PID" <<'PY'
import json,sys
print(json.dumps({"items":[{"productId":sys.argv[1],"cantidad":1} for _ in range(51)]}))
PY
)
echo -n "orden_51_items -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/orders" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d "$ITEMS"

# Timeout interno: detener ms-products y crear una orden
docker compose stop ms-products >/dev/null
echo -n "orden_sin_products -> "; curl -s -o /dev/null -w '%{http_code} (%{time_total}s)\n' \
  -X POST "$BASE/orders" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"'"$PID"'","cantidad":1}]}'
docker compose start ms-products >/dev/null
```

**Salida esperada:**
```
limit=100    -> 200
limit=101    -> 400
limit=-1     -> 400
page=0       -> 400
orden_51_items -> 400
orden_sin_products -> 503 (≈5.0s)
```

---

<a id="cwe-284"></a>
## 11. E — CWE-284: Improper Access Control

### 1. Identificador CWE y categoría STRIDE
**E — CWE-284: Improper Access Control** (acceso a funciones administrativas).

### 2. Amenaza y escenario de ataque
Un usuario modifica una solicitud HTTP para acceder a funcionalidades exclusivas de administración,
como registrar usuarios, actualizar roles o escribir en el catálogo, sin poseer el rol requerido.

### 3. Mitigación implementada en SecureShop
- **Denegación por defecto (fail-safe defaults):** `JwtAuthGuard` y `RolesGuard` están registrados
  como **`APP_GUARD` globales**. Todo endpoint exige autenticación salvo los marcados `@Public()`, y
  todo endpoint con `@Roles(...)` exige el rol indicado.
- Los roles se comparan en mayúsculas y de forma exacta; si no coinciden → **403**.
- En `ms-users` los roles se resuelven **desde PostgreSQL** (`user_roles → roles`) en cada request; en
  `ms-products`/`ms-orders` se toman del JWT firmado.
- Las rutas internas tienen doble control: bloqueo perimetral + `x-internal-key`.

> **Honestidad técnica:** los roles en `ms-products` y `ms-orders` provienen del JWT firmado; un cambio
> de rol en `ms-users` surte efecto en esos servicios en el siguiente login (o al expirar el token, 15
> min). `ms-users` sí refleja cambios de rol de inmediato porque consulta la BD.

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-users/src/app.module.ts:88-115` — guards globales en orden Throttler → JWT → Roles.
- `ms-users/src/auth/guards/jwt-auth/jwt-auth.guard.ts:13-24`.
- `ms-users/src/auth/guards/roles/roles.guard.ts:21-60`.
- `ms-products/src/app.module.ts:82-108` y `ms-orders/src/app.module.ts:81-108` — mismos guards.
- `ms-users/src/users/users.controller.ts:36-49,125-166` — `@Roles('ADMIN')`.

### 5. Fragmento de código real
```ts
// ms-users/src/app.module.ts:88-115
providers: [
  /*
   * 1. Rate Limiting
   */
  {
    provide: APP_GUARD,
    useClass: ThrottlerGuard,
  },

  /*
   * 2. Autenticación JWT
   */
  {
    provide: APP_GUARD,
    useClass: JwtAuthGuard,
  },

  /*
   * 3. Autorización por roles
   */
  {
    provide: APP_GUARD,
    useClass: RolesGuard,
  },
],
```

```ts
// ms-users/src/auth/guards/jwt-auth/jwt-auth.guard.ts:13-24
canActivate(context: ExecutionContext) {
  const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
    context.getHandler(),
    context.getClass(),
  ]);

  if (isPublic) {
    return true;
  }

  return super.canActivate(context);
}
```

```ts
// ms-users/src/auth/guards/roles/roles.guard.ts:21-33,50-58
const requiredRoles = this.reflector.getAllAndOverride<string[]>(
  ROLES_KEY,
  [context.getHandler(), context.getClass()],
);

if (!requiredRoles || requiredRoles.length === 0) {
  return true;
}
...
const currentRoles = new Set(user.roles.map((role) => role.toUpperCase()));

const authorized = requiredRoles.some((requiredRole) =>
  currentRoles.has(requiredRole.toUpperCase()),
);

if (!authorized) {
  throw new ForbiddenException('No posee los roles requeridos');
}
```

```ts
// ms-users/src/users/users.controller.ts:36-49
@Post()
@Roles('ADMIN')
@Throttle({
  default: {
    limit: 10,
    ttl: 60_000,
  },
})
create(
  @Body()
  dto: CreateUserDto,
) {
  return this.usersService.create(dto);
}
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `User Service (ms-users)`.
- **Sin token:** `GET /api/v1/users` → **401** (no autenticado).
- **Caso CLIENTE (nataly):**
  - `POST /api/v1/users` → **403**.
  - `PATCH /api/v1/users/<id>` → **403**.
  - `POST /api/v1/roles` → **403**.
- **Caso ADMIN:**
  - `POST /api/v1/users` con body válido → **201**.
- **Caso CLIENTE escribe catálogo (`Product Service`):** `POST /api/v1/products` → **403** (refuerza
  CWE-285 con el mismo guard global).

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
NATALY=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"identifier":"nataly","password":"ClienteSeguro2026!"}' | jq -r '.accessToken')
ADMIN=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"identifier":"admin","password":"AdminSeguro2026!"}' | jq -r '.accessToken')

echo -n "sin_token        -> "; curl -s -o /dev/null -w '%{http_code}\n' "$BASE/users"
echo -n "cliente_users    -> "; curl -s -o /dev/null -w '%{http_code}\n' "$BASE/users" -H "Authorization: Bearer $NATALY"
echo -n "cliente_roles    -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/roles" \
  -H "Authorization: Bearer $NATALY" -H 'Content-Type: application/json' -d '{"rol":"HACK"}'

echo -n "admin_crea_user  -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/users" \
  -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' \
  -d '{"cedula":"1700000010","nombres":"Prueba","apellidos":"Admin","fechaNacimiento":"2000-01-01","email":"prueba.admin@secureshop.ec","telefono":"0990000010"}'
```

**Salida esperada:**
```
sin_token        -> 401
cliente_users    -> 403
cliente_roles    -> 403
admin_crea_user  -> 201
```

---

<a id="cwe-862"></a>
## 12. E — CWE-862: Missing Authorization

### 1. Identificador CWE y categoría STRIDE
**E — CWE-862: Missing Authorization** (acceso no autorizado a pedidos de otros usuarios).

### 2. Amenaza y escenario de ataque
Un usuario aprovecha la falta de validación de permisos sobre los recursos para consultar, listar,
modificar o gestionar pedidos pertenecientes a otras cuentas.

### 3. Mitigación implementada en SecureShop
- `GET /api/v1/orders` filtra por **propietario**: un `CLIENTE` solo recibe sus pedidos; un
  `OPERADOR` puede ver todos.
- `GET /api/v1/orders/:id` verifica propiedad (CWE-639) antes de responder.
- `PATCH /api/v1/orders/:id/status` exige `@Roles('OPERADOR')`; un `CLIENTE` no puede gestionar
  estados ni siquiera de sus propios pedidos.
- El `userId` siempre procede del JWT verificado.

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-orders/src/orders/orders.service.ts:230-256` — `findAll` con filtro por propietario.
- `ms-orders/src/orders/orders.service.ts:258-277` — `findOne` con ownership.
- `ms-orders/src/orders/orders.controller.ts:109-166` — `@Roles('CLIENTE','OPERADOR')` y `@Roles('OPERADOR')`.

### 5. Fragmento de código real
```ts
// ms-orders/src/orders/orders.service.ts:230-245
async findAll(user: AuthenticatedUser, pagination: PaginationQueryDto) {
  const { page, limit } = pagination;

  const isOperador = hasRole(user, 'OPERADOR');

  const [data, total] = await this.orderRepository.findAndCount({
    where: isOperador ? {} : { userId: user.userId },
    relations: {
      items: true,
    },
    order: {
      fechaCreacion: 'DESC',
    },
    skip: (page - 1) * limit,
    take: limit,
  });
```

```ts
// ms-orders/src/orders/orders.controller.ts:109-133
@Get()
@Roles('CLIENTE', 'OPERADOR')
findAll(
  @CurrentUser() user: AuthenticatedUser,
  @Query() pagination: PaginationQueryDto,
) {
  return this.ordersService.findAll(user, pagination);
}

@Post()
@Roles('CLIENTE')
@Throttle({
  default: {
    limit: 20,
    ttl: 60_000,
  },
})
create(
  @Body()
  dto: CreateOrderDto,
  @CurrentUser() user: AuthenticatedUser,
  @Req() request: RequestWithId,
) {
  return this.ordersService.create(dto, user, request.requestId);
}
```

```ts
// ms-orders/src/orders/orders.controller.ts:150-166
@Patch(':id/status')
@Roles('OPERADOR')
updateStatus(
  @Param(
    'id',
    new ParseUUIDPipe({
      version: '4',
    }),
  )
  id: string,
  @Body()
  dto: UpdateOrderStatusDto,
  @CurrentUser() user: AuthenticatedUser,
  @Req() request: RequestWithId,
) {
  return this.ordersService.updateStatus(id, dto, user, request.requestId);
}
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
- **Definición:** `Order Service (ms-orders)`.
- **Paso 1:** con `nataly`, `GET /api/v1/orders` → **200**; `data` contiene solo sus pedidos.
- **Paso 2:** crear el segundo cliente `cliente2` (ver CWE-639) y autenticarse con él.
- **Paso 3:** `GET /api/v1/orders` con `cliente2` → **200**; `data` solo con sus propios pedidos
  (inicialmente vacío).
- **Paso 4:** `PATCH /api/v1/orders/<id-de-nataly>/status` con `cliente2` y
  `{"estado":"APROBADA"}` → **403** (un `CLIENTE` no gestiona estados).
- **Paso 5:** `PATCH /api/v1/orders/<id-de-nataly>/status` con `operador` y
  `{"estado":"APROBADA"}` → **200** (orden `PENDIENTE`).

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
login() { curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d "{\"identifier\":\"$1\",\"password\":\"$2\"}" | jq -r '.accessToken'; }

ADMIN=$(login admin 'AdminSeguro2026!')
NATALY=$(login nataly 'ClienteSeguro2026!')
OPERADOR=$(login operador 'OperadorSeguro2026!')

# Crear cliente2 si no existe (ignorar error de duplicado)
CLIENTE_ROLE=$(curl -s "$BASE/roles?limit=100" -H "Authorization: Bearer $ADMIN" \
  | jq -r '.data[] | select(.rol=="CLIENTE") | .id')
curl -s -o /dev/null -X POST "$BASE/users" -H "Authorization: Bearer $ADMIN" \
  -H 'Content-Type: application/json' \
  -d '{"cedula":"1700000009","nombres":"Cliente","apellidos":"Ajeno","fechaNacimiento":"2000-01-01","email":"cliente2@secureshop.ec","telefono":"0990000009","roleId":"'"$CLIENTE_ROLE"'"}'
CLIENTE2=$(login cliente2@secureshop.ec '1700000009')

PID=$(curl -s "$BASE/products" -H "Authorization: Bearer $NATALY" | jq -r '.data[0].id')
NATALY_ORDER=$(curl -s -X POST "$BASE/orders" -H "Authorization: Bearer $NATALY" \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"'"$PID"'","cantidad":1}]}' | jq -r '.id')

echo -n "cliente2_lista_sus_ordenes -> "
curl -s "$BASE/orders" -H "Authorization: Bearer $CLIENTE2" | jq -c '{total:.meta.total,ids:[.data[].id]}'

echo -n "cliente2_aprueba_ajena     -> "; curl -s -o /dev/null -w '%{http_code}\n' \
  -X PATCH "$BASE/orders/$NATALY_ORDER/status" \
  -H "Authorization: Bearer $CLIENTE2" -H 'Content-Type: application/json' \
  -d '{"estado":"APROBADA"}'

echo -n "operador_aprueba_ajena     -> "; curl -s -o /dev/null -w '%{http_code}\n' \
  -X PATCH "$BASE/orders/$NATALY_ORDER/status" \
  -H "Authorization: Bearer $OPERADOR" -H 'Content-Type: application/json' \
  -d '{"estado":"APROBADA"}'
```

**Salida esperada:**
```
cliente2_lista_sus_ordenes -> {"total":0,"ids":[]}
cliente2_aprueba_ajena     -> 403
operador_aprueba_ajena     -> 200
```

---

<a id="cwe-269"></a>
## 13. Anexo E — CWE-269: Improper Privilege Management (Separation of Duties)

### 1. Identificador CWE y categoría STRIDE
**E — CWE-269: Improper Privilege Management** (abuso multi-rol `CLIENTE` + `OPERADOR`).

### 2. Amenaza y escenario de ataque
Un usuario con **dos roles** (`CLIENTE` y `OPERADOR`) crea una orden como cliente y luego usa su rol
de operador para **aprobar o rechazar su propia orden**, obteniendo beneficios, evitando controles o
falseando el flujo de negocio.

### 3. Mitigación implementada en SecureShop
- **Separation of Duties (SoD):** en `updateStatus`, si `order.userId === user.userId` se lanza **403**
  antes de cualquier cambio, aunque el usuario tenga `OPERADOR`.
- Solo se pueden gestionar órdenes en estado **`PENDIENTE`** (evita reprocesos y carreras).
- El `aprobadoPor` se registra con el `userId` del operador y la acción queda en `order_audit_logs`.
- Un `OPERADOR` sí puede aprobar órdenes de **otros** usuarios (control positivo).

### 4. Ruta(s) exacta(s) del archivo(s)
- `ms-orders/src/orders/orders.service.ts:279-328` — `updateStatus`; bloque SoD en `300-310`.
- `ms-orders/src/orders/orders.controller.ts:150-166` — `@Roles('OPERADOR')`.
- `ms-orders/src/orders/dto/update-order-status.dto.ts:1-6` — solo `APROBADA`/`RECHAZADA`.

### 5. Fragmento de código real
```ts
// ms-orders/src/orders/orders.service.ts:295-310
/*
 * Separation of Duties: un operador no puede aprobar ni
 * rechazar sus propias órdenes aunque posea también el rol
 * CLIENTE (CWE-269 / CWE-284).
 */
if (order.userId === user.userId) {
  throw new ForbiddenException(
    'Conflicto de intereses: un operador no puede aprobar ni rechazar sus propias órdenes (Separation of Duties)',
  );
}

if (order.estado !== 'PENDIENTE') {
  throw new ConflictException(
    'La orden ya fue procesada (solo se pueden gestionar órdenes PENDIENTE)',
  );
}
```

```ts
// ms-orders/src/orders/dto/update-order-status.dto.ts:1-6
import { IsIn } from 'class-validator';

export class UpdateOrderStatusDto {
  @IsIn(['APROBADA', 'RECHAZADA'])
  estado!: 'APROBADA' | 'RECHAZADA';
}
```

### 6. Ejemplo de prueba en vivo en Swagger (`http://localhost:3000/docs`)
**Paso 1 — crear usuario dual (User Service, `admin`):**
- Obtener `roleId` de `CLIENTE` con `GET /api/v1/roles`.
- `POST /api/v1/users`:
  ```json
  {
    "cedula":"1700000011",
    "nombres":"Dual",
    "apellidos":"Operador",
    "fechaNacimiento":"2000-01-01",
    "email":"dual@secureshop.ec",
    "telefono":"0990000011",
    "roleId":"<ROLE_ID_CLIENTE>"
  }
  ```
  Esperado: **201** (contraseña inicial = `1700000011`).
- Obtener `roleId` de `OPERADOR` con `GET /api/v1/roles`.
- `POST /api/v1/user-roles`:
  ```json
  {"userId":"<DUAL_USER_ID>","roleId":"<ROLE_ID_OPERADOR>"}
  ```
  Esperado: **201** y fila `ASSIGN` en `role_audit_logs`.

**Paso 2 — login dual:** `{"identifier":"dual@secureshop.ec","password":"1700000011"}` → **200**.

**Paso 3 — crear su propia orden (`Order Service`, rol CLIENTE):**
```json
{"items":[{"productId":"<PRODUCT_ID>","cantidad":1}]}
```
Esperado: **201**, estado `PENDIENTE`.

**Paso 4 — intentar aprobar su propia orden (rol OPERADOR):**
- `PATCH /api/v1/orders/<id-de-su-orden>/status`
  ```json
  {"estado":"APROBADA"}
  ```
  Esperado: **403** `"Conflicto de intereses: un operador no puede aprobar ni rechazar sus propias órdenes (Separation of Duties)"`.

**Paso 5 — control positivo:** con `operador` (otra persona), aprobar la orden de `nataly` →
**200**.

### 7. Ejemplo de prueba en consola
```bash
BASE=http://localhost:3000/api/v1
login() { curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d "{\"identifier\":\"$1\",\"password\":\"$2\"}" | jq -r '.accessToken'; }

ADMIN=$(login admin 'AdminSeguro2026!')
OPERADOR=$(login operador 'OperadorSeguro2026!')
CLIENTE_ROLE=$(curl -s "$BASE/roles?limit=100" -H "Authorization: Bearer $ADMIN" \
  | jq -r '.data[] | select(.rol=="CLIENTE") | .id')
OPERADOR_ROLE=$(curl -s "$BASE/roles?limit=100" -H "Authorization: Bearer $ADMIN" \
  | jq -r '.data[] | select(.rol=="OPERADOR") | .id')

# Crear usuario dual con rol CLIENTE
DUAL_ID=$(curl -s -X POST "$BASE/users" -H "Authorization: Bearer $ADMIN" \
  -H 'Content-Type: application/json' \
  -d '{"cedula":"1700000011","nombres":"Dual","apellidos":"Operador","fechaNacimiento":"2000-01-01","email":"dual@secureshop.ec","telefono":"0990000011","roleId":"'"$CLIENTE_ROLE"'"}' \
  | jq -r '.id')
echo "DUAL_ID=$DUAL_ID"

# Asignar además OPERADOR
echo -n "asignar_operador -> "; curl -s -o /dev/null -w '%{http_code}\n' -X POST "$BASE/user-roles" \
  -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' \
  -d '{"userId":"'"$DUAL_ID"'","roleId":"'"$OPERADOR_ROLE"'"}'

# Login del usuario dual (password inicial = cédula)
DUAL=$(login dual@secureshop.ec '1700000011')

# Crear su propia orden como CLIENTE
PID=$(curl -s "$BASE/products" -H "Authorization: Bearer $DUAL" | jq -r '.data[0].id')
OWN_ORDER=$(curl -s -X POST "$BASE/orders" -H "Authorization: Bearer $DUAL" \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":"'"$PID"'","cantidad":1}]}' | jq -r '.id')
echo "OWN_ORDER=$OWN_ORDER"

# Intentar auto-aprobarse (SoD)
echo -n "dual_autoaprueba -> "; curl -s -w ' %{http_code}\n' -X PATCH \
  "$BASE/orders/$OWN_ORDER/status" -H "Authorization: Bearer $DUAL" \
  -H 'Content-Type: application/json' -d '{"estado":"APROBADA"}'

# Auditoría del intento/acciones
docker exec -T orders-postgres psql -U order_app -d order_db -c \
  "SELECT order_id, actor_user_id, accion, estado_anterior, estado_nuevo, request_id, fecha_evento
   FROM public.order_audit_logs WHERE order_id = '$OWN_ORDER' ORDER BY fecha_evento;"
```

**Salida esperada:**
```
asignar_operador -> 201
dual_autoaprueba -> {"statusCode":403,"message":"Conflicto de intereses: un operador no puede aprobar ni rechazar sus propias órdenes (Separation of Duties)",...} 403
 order_id | actor_user_id |    accion     | estado_anterior | estado_nuevo | ...
----------+---------------+--------------+-----------------+--------------+-----
 <uuid>   | <DUAL_ID>     | ORDEN_CREADA |                 | PENDIENTE    | ...
```

---

## Cierre rápido para la defensa

1. **S** → identidad (CWE-287) y servicios (CWE-290): Argon2id + JWT/tokenVersion y `x-internal-key` + bloqueo `/internal/`.
2. **T** → catálogo (CWE-285) y pedidos (CWE-20): RBAC `OPERADOR`, DTO estricto, recálculo de precios y triggers FDW parametrizados.
3. **R** → pedidos (CWE-778) y administración (CWE-223): `order_audit_logs`, `product_audit_logs`, `role_audit_logs` con actor, valores anterior/nuevo y `X-Request-Id`.
4. **I** → usuarios (CWE-200) y pedidos (CWE-639): `@Exclude`/`select:false`, filtro de errores y ownership.
5. **D** → Gateway (CWE-770) y microservicios (CWE-400): rate limiting, payload 256 kb, paginación ≤100, arrays ≤50 y timeouts de 5 s.
6. **E** → administrativas (CWE-284), pedidos ajenos (CWE-862) y multi-rol (CWE-269): guards globales fail-safe y Separation of Duties.
