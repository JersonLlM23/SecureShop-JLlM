# Evidencias de Pruebas — SecureShop

Este documento registra la salida real de las verificaciones ejecutadas contra
el entorno Docker Compose de SecureShop. Las evidencias son reproducibles con
los comandos indicados.

## 1. Estado del entorno

```bash
docker compose ps
```

Salida verificada: los siete contenedores activos (cuatro servicios `running` y
las tres bases PostgreSQL en estado `healthy`).

## 2. Verificación integral de seguridad (API Gateway)

Comando:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\verify-secureshop.ps1
```

Salida real obtenida (resumen: **34 PASS / 0 FAIL**, exit code `0`):

```text
==============================================================
 SecureShop - Verificacion integral de seguridad (API Gateway)
 Base: http://localhost:3000/api/v1
==============================================================

[0] Gateway: health, cabeceras y rutas internas
PASS  Health agregado responde 200
PASS  Ruta interna bloqueada por el Gateway (403)
PASS  Rechazo sin autenticacion GET /orders -> 401
PASS  Cabecera X-Content-Type-Options: nosniff
PASS  Respuesta incluye X-Request-Id
PASS  X-Powered-By oculto

[1] Login de usuarios base
PASS  Login admin (200)
PASS  Login operador (200)
PASS  Login nataly CLIENTE (200)
PASS  admin posee rol ADMIN
PASS  operador posee rol OPERADOR
PASS  nataly posee rol CLIENTE

[rollback] fallo controlado con dos items y verificacion de estado
PASS  captura estado inicial rollback
PASS  creacion parcial rechazada con error controlado
PASS  rollback mantiene conteo inicial de orders
PASS  rollback mantiene conteo inicial de order_items
PASS  rollback mantiene stock intacto

[2] admin: privilegios indebidos (403)
PASS  admin POST /products -> 403
PASS  admin POST /orders -> 403

[3] operador: separacion de funciones
PASS  operador POST /users -> 403
PASS  operador POST /orders -> 403
PASS  operador POST /products -> 201

[4] nataly CLIENTE: creacion de orden y controles
PASS  nataly POST /orders valida -> 201
PASS  nataly POST /orders con precio/userId -> 400
PASS  nataly auto-aprobacion -> 403

[5] Aprobacion por operador y Separation of Duties
PASS  operador aprueba orden de nataly -> 200
PASS  Roles CLIENTE y OPERADOR disponibles
PASS  usuario dual obtiene rol OPERADOR
PASS  usuario dual posee rol CLIENTE
PASS  login usuario dual (CLIENTE + OPERADOR)
PASS  usuario dual crea su propia orden -> 201
PASS  usuario dual auto-aprobacion -> 403 (SoD)

[fdw] restriccion directa en order_db
PASS  FDW rechaza usuario inexistente (23503)
PASS  FDW rechaza stock insuficiente (23514)

==============================================================
 RESULTADO: 34 PASS / 0 FAIL
==============================================================
```

## 3. Verificación directa en base de datos (postgres_fdw)

Comando:

```powershell
Get-Content .\database\test-fdw-security.sql | docker compose exec -T orders-postgres psql -U order_app -d order_db -v VERBOSITY=verbose
```

Salida real obtenida:

```text
ERROR:  23503: INTEGRIDAD_BD_VIOLADA: El usuario 00000000-0000-4000-8000-000000000999 no existe o está inactivo en user_db (CWE-20/CWE-284)
CONTEXT:  PL/pgSQL function fn_validar_usuario_orden() line 18 at RAISE
LOCATION:  exec_stmt_raise, pl_exec.c:3909
ERROR:  23503: INTEGRIDAD_BD_VIOLADA: El producto 00000000-0000-4000-8000-000000000888 no existe o está inactivo en product_db
CONTEXT:  PL/pgSQL function fn_validar_producto_detalle_orden() line 20 at RAISE
LOCATION:  exec_stmt_raise, pl_exec.c:3909
```

Adicionalmente, `verify-secureshop.ps1` confirma `23514` al intentar insertar un
`order_item` con cantidad superior al stock real del producto foráneo.

## 4. Rollback transaccional

La sección `[rollback]` de `verify-secureshop.ps1` envía una orden con dos
ítems donde el segundo es inválido y comprueba:

- `creacion parcial rechazada con error controlado` → PASS (400/404/409).
- `rollback mantiene conteo inicial de orders` → PASS.
- `rollback mantiene conteo inicial de order_items` → PASS.
- `rollback mantiene stock intacto` → PASS.

Conclusión: no quedan órdenes, ítems ni reservas de stock huérfanas tras el
fallo controlado.

## 5. Pruebas unitarias Shift Left (`npm test`)

Comando:

```bash
cd ms-orders
npm test
```

Salida real:

```text
 RUN  v4.1.12 .../ms-orders

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

Casos cubiertos en `ms-orders/src/orders/orders.service.spec.ts`:

1. Agrupación de ítems duplicados y cálculo decimal exacto (10.10 x 3 = 30.30).
2. Uso del `userId` del JWT e ignorancia de un `userId` enviado por el cliente.
3. Rechazo de ítems con stock insuficiente antes de persistir la orden.
