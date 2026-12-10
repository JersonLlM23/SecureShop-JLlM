#!/usr/bin/env bash
#
# Verificacion integral de seguridad de SecureShop a traves del API Gateway.
#
# Ejecuta los casos de prueba del examen contra http://localhost:3000/api/v1.
# Requiere la arquitectura levantada con docker compose y curl + python3.
#
# Uso:
#   ./scripts/verify-secureshop.sh [BASE_URL]

set -uo pipefail

BASE="${1:-http://localhost:3000/api/v1}"

PASS=0
FAIL=0

HTTP_STATUS=""
HTTP_BODY=""

check() {
  local name="$1" condition="$2" detail="${3:-}"
  if [ "$condition" = "1" ]; then
    PASS=$((PASS + 1))
    printf 'PASS  %s\n' "$name"
  else
    FAIL=$((FAIL + 1))
    printf 'FAIL  %s  %s\n' "$name" "$detail"
  fi
}

expect() {
  local name="$1" expected="$2"
  if [ "$HTTP_STATUS" = "$expected" ]; then
    check "$name" 1
  else
    check "$name" 0 "esperado $expected, obtenido $HTTP_STATUS: $HTTP_BODY"
  fi
}

api() {
  local method="$1" path="$2" token="${3:-}" body="${4:-}"
  local tmp
  tmp="$(mktemp)"

  local args=(-s -o "$tmp" -w '%{http_code}' -X "$method" "$BASE$path")

  if [ -n "$token" ]; then
    args+=(-H "Authorization: Bearer $token")
  fi

  if [ -n "$body" ]; then
    args+=(-H 'Content-Type: application/json' --data "$body")
  fi

  HTTP_STATUS="$(curl "${args[@]}")" || HTTP_STATUS="000"
  HTTP_BODY="$(cat "$tmp")"
  rm -f "$tmp"
}

# Extrae un valor JSON por ruta con puntos (ej: data.0.id).
jget() {
  local json="$1" path="$2"
  printf '%s' "$json" | python3 -c '
import json
import sys

try:
    value = json.load(sys.stdin)
except Exception:
    sys.exit(0)

for key in sys.argv[1].split("."):
    if value is None:
        sys.exit(0)
    if isinstance(value, list):
        try:
            value = value[int(key)]
        except Exception:
            sys.exit(0)
    elif isinstance(value, dict):
        value = value.get(key)
    else:
        sys.exit(0)

if value is None:
    sys.exit(0)

if isinstance(value, (dict, list)):
    print(json.dumps(value, separators=(",", ":")))
else:
    print(value)
' "$path"
}

role_id_by_name() {
  local json="$1" name="$2"
  printf '%s' "$json" | python3 -c '
import json
import sys

try:
    obj = json.load(sys.stdin)
except Exception:
    sys.exit(0)

for role in obj.get("data", []):
    if role.get("rol") == sys.argv[1]:
        print(role.get("id"))
        break
' "$name"
}

get_token() {
  local identifier="$1" password="$2"
  api POST "/auth/login" "" "$(printf '{"identifier":"%s","password":"%s"}' "$identifier" "$password")"
  if [ "$HTTP_STATUS" = "200" ]; then
    jget "$HTTP_BODY" "accessToken"
  fi
}

echo "=============================================================="
echo " SecureShop - Verificacion integral de seguridad (API Gateway)"
echo " Base: $BASE"
echo "=============================================================="

if ! command -v curl >/dev/null 2>&1 || ! command -v python3 >/dev/null 2>&1; then
  echo "Se requiere curl y python3 para ejecutar este script." >&2
  exit 1
fi

if ! curl -s -o /dev/null "$BASE/health"; then
  echo "No se pudo conectar con $BASE. Levante la arquitectura con docker compose." >&2
  exit 1
fi

# ----------------------------------------------------------
# 0. Disponibilidad y controles perimetrales del Gateway
# ----------------------------------------------------------
echo ""
echo "[0] Gateway: health, cabeceras y rutas internas"

api GET "/health"
expect "Health agregado responde 200" 200

api GET "/products/internal/00000000-0000-4000-8000-000000000000"
expect "Ruta interna bloqueada por el Gateway (403)" 403

api GET "/orders"
expect "Rechazo sin autenticacion GET /orders -> 401" 401

HEADERS="$(curl -s -D - -o /dev/null "$BASE/health")"
printf '%s' "$HEADERS" | grep -qi '^X-Content-Type-Options: nosniff' && NOSNIFF=1 || NOSNIFF=0
check "Cabecera X-Content-Type-Options: nosniff" "$NOSNIFF"
printf '%s' "$HEADERS" | grep -qi '^X-Request-Id:' && REQID=1 || REQID=0
check "Respuesta incluye X-Request-Id" "$REQID"
printf '%s' "$HEADERS" | grep -qi '^X-Powered-By:' && POWERED=1 || POWERED=0
check "X-Powered-By oculto" "$([ "$POWERED" = "1" ] && echo 0 || echo 1)"

# ----------------------------------------------------------
# 1. Login con admin, operador y nataly
# ----------------------------------------------------------
echo ""
echo "[1] Login de usuarios base"

api POST "/auth/login" "" '{"identifier":"admin","password":"AdminSeguro2026!"}'
expect "Login admin (200)" 200
ADMIN_TOKEN="$(jget "$HTTP_BODY" "accessToken")"
ADMIN_ROLES="$(jget "$HTTP_BODY" "user.roles")"

api POST "/auth/login" "" '{"identifier":"operador","password":"OperadorSeguro2026!"}'
expect "Login operador (200)" 200
OPERADOR_TOKEN="$(jget "$HTTP_BODY" "accessToken")"
OPERADOR_ROLES="$(jget "$HTTP_BODY" "user.roles")"

api POST "/auth/login" "" '{"identifier":"nataly","password":"ClienteSeguro2026!"}'
expect "Login nataly CLIENTE (200)" 200
CLIENTE_TOKEN="$(jget "$HTTP_BODY" "accessToken")"
CLIENTE_ROLES="$(jget "$HTTP_BODY" "user.roles")"

if [ -z "$ADMIN_TOKEN" ] || [ -z "$OPERADOR_TOKEN" ] || [ -z "$CLIENTE_TOKEN" ]; then
  echo ""
  echo "No fue posible obtener tokens base. Abortando verificacion." >&2
  exit 1
fi

printf '%s' "$ADMIN_ROLES" | grep -q 'ADMIN' && C=1 || C=0
check "admin posee rol ADMIN" "$C"
printf '%s' "$OPERADOR_ROLES" | grep -q 'OPERADOR' && C=1 || C=0
check "operador posee rol OPERADOR" "$C"
printf '%s' "$CLIENTE_ROLES" | grep -q 'CLIENTE' && C=1 || C=0
check "nataly posee rol CLIENTE" "$C"

# ----------------------------------------------------------
# Datos base: productos iniciales (sembrados)
# ----------------------------------------------------------
api GET "/products?limit=10" "$CLIENTE_TOKEN"
PRODUCT_ID="$(jget "$HTTP_BODY" "data.0.id")"
CATEGORY_ID="$(jget "$HTTP_BODY" "data.0.category.id")"

if [ -z "$PRODUCT_ID" ] || [ -z "$CATEGORY_ID" ]; then
  echo ""
  echo "No hay productos iniciales disponibles. Verifique el seed de ms-products." >&2
  exit 1
fi

ORDER_BODY="$(printf '{"items":[{"productId":"%s","cantidad":1}]}' "$PRODUCT_ID")"
PRODUCT_BODY="$(printf '{"nombre":"Producto Gate %s","descripcion":"Producto de verificacion del API Gateway","precio":12.5,"stock":5,"categoryId":"%s"}' "$(date +%Y%m%d%H%M%S%N)" "$CATEGORY_ID")"

# ----------------------------------------------------------
# Prueba repetible de rollback y estado final
# ----------------------------------------------------------
echo ""
echo "[rollback] fallo controlado con dos items y verificacion de estado"

ROLLBACK_STOCK_INITIAL="$(jget "$HTTP_BODY" "data.0.stock")"
ROLLBACK_ORDERS_INITIAL="$(docker compose exec -T orders-postgres psql -U order_app -d order_db -tAc 'SELECT count(*) FROM public.orders;' 2>/dev/null | tr -d '[:space:]')"
ROLLBACK_ITEMS_INITIAL="$(docker compose exec -T orders-postgres psql -U order_app -d order_db -tAc 'SELECT count(*) FROM public.order_items;' 2>/dev/null | tr -d '[:space:]')"

if [[ -z "$ROLLBACK_STOCK_INITIAL" || -z "$ROLLBACK_ORDERS_INITIAL" || -z "$ROLLBACK_ITEMS_INITIAL" ]]; then
  check "captura estado inicial rollback" 0 "stock=$ROLLBACK_STOCK_INITIAL orders=$ROLLBACK_ORDERS_INITIAL items=$ROLLBACK_ITEMS_INITIAL"
else
  check "captura estado inicial rollback" 1

  ROLLBACK_BODY="$(printf '{"items":[{"productId":"%s","cantidad":1},{"productId":"00000000-0000-4000-8000-000000000888","cantidad":1}]}' "$PRODUCT_ID")"
  api POST "/orders" "$CLIENTE_TOKEN" "$ROLLBACK_BODY"

  case "$HTTP_STATUS" in
    400|404|409) check "creacion parcial rechazada con error controlado" 1 ;;
    *) check "creacion parcial rechazada con error controlado" 0 "esperado 400/404/409, obtenido $HTTP_STATUS: $HTTP_BODY" ;;
  esac

  ROLLBACK_ORDERS_FINAL="$(docker compose exec -T orders-postgres psql -U order_app -d order_db -tAc 'SELECT count(*) FROM public.orders;' 2>/dev/null | tr -d '[:space:]')"
  ROLLBACK_ITEMS_FINAL="$(docker compose exec -T orders-postgres psql -U order_app -d order_db -tAc 'SELECT count(*) FROM public.order_items;' 2>/dev/null | tr -d '[:space:]')"

  check "rollback mantiene conteo inicial de orders" "$([[ "$ROLLBACK_ORDERS_FINAL" == "$ROLLBACK_ORDERS_INITIAL" ]] && echo 1 || echo 0)" "inicial=$ROLLBACK_ORDERS_INITIAL final=$ROLLBACK_ORDERS_FINAL"
  check "rollback mantiene conteo inicial de order_items" "$([[ "$ROLLBACK_ITEMS_FINAL" == "$ROLLBACK_ITEMS_INITIAL" ]] && echo 1 || echo 0)" "inicial=$ROLLBACK_ITEMS_INITIAL final=$ROLLBACK_ITEMS_FINAL"

  api GET "/products?limit=10" "$CLIENTE_TOKEN"
  ROLLBACK_STOCK_FINAL="$(jget "$HTTP_BODY" "data.0.stock")"
  check "rollback mantiene stock intacto" "$([[ "$ROLLBACK_STOCK_FINAL" == "$ROLLBACK_STOCK_INITIAL" ]] && echo 1 || echo 0)" "inicial=$ROLLBACK_STOCK_INITIAL final=$ROLLBACK_STOCK_FINAL"
fi

# ----------------------------------------------------------
# 2. admin: no puede crear producto ni orden (403)
# ----------------------------------------------------------
echo ""
echo "[2] admin: privilegios indebidos (403)"

api POST "/products" "$ADMIN_TOKEN" "$PRODUCT_BODY"
expect "admin POST /products -> 403" 403

api POST "/orders" "$ADMIN_TOKEN" "$ORDER_BODY"
expect "admin POST /orders -> 403" 403

# ----------------------------------------------------------
# 3. operador: no puede crear usuario ni orden,
#    pero SI puede crear producto (201)
# ----------------------------------------------------------
echo ""
echo "[3] operador: separacion de funciones"

api POST "/users" "$OPERADOR_TOKEN" '{"cedula":"1799999998","nombres":"Temp","apellidos":"Operador","fechaNacimiento":"1990-01-01","email":"temp.operador@secureshop.ec","telefono":"0999999998"}'
expect "operador POST /users -> 403" 403

api POST "/orders" "$OPERADOR_TOKEN" "$ORDER_BODY"
expect "operador POST /orders -> 403" 403

api POST "/products" "$OPERADOR_TOKEN" "$PRODUCT_BODY"
expect "operador POST /products -> 201" 201

# ----------------------------------------------------------
# 4. nataly (CLIENTE): orden valida, inyeccion de campos
#    prohibidos y auto-aprobacion
# ----------------------------------------------------------
echo ""
echo "[4] nataly CLIENTE: creacion de orden y controles"

api POST "/orders" "$CLIENTE_TOKEN" "$ORDER_BODY"
expect "nataly POST /orders valida -> 201" 201
ORDER_ID="$(jget "$HTTP_BODY" "id")"

INJECTED_BODY="$(printf '{"items":[{"productId":"%s","cantidad":1}],"precio":0,"userId":"00000000-0000-4000-8000-000000000000"}' "$PRODUCT_ID")"
api POST "/orders" "$CLIENTE_TOKEN" "$INJECTED_BODY"
expect "nataly POST /orders con precio/userId -> 400" 400

if [ -n "$ORDER_ID" ]; then
  api PATCH "/orders/$ORDER_ID/status" "$CLIENTE_TOKEN" '{"estado":"APROBADA"}'
  expect "nataly auto-aprobacion -> 403" 403
else
  check "nataly auto-aprobacion -> 403" 0 "no se obtuvo id de la orden"
fi

# ----------------------------------------------------------
# 5. operador aprueba la orden y Separation of Duties
# ----------------------------------------------------------
echo ""
echo "[5] Aprobacion por operador y Separation of Duties"

if [ -n "$ORDER_ID" ]; then
  api PATCH "/orders/$ORDER_ID/status" "$OPERADOR_TOKEN" '{"estado":"APROBADA"}'
  expect "operador aprueba orden de nataly -> 200" 200
else
  check "operador aprueba orden de nataly -> 200" 0 "no se obtuvo id de la orden"
fi

api GET "/roles?limit=20" "$ADMIN_TOKEN"
ROLES_BODY="$HTTP_BODY"
CLIENTE_ROLE_ID="$(role_id_by_name "$ROLES_BODY" "CLIENTE")"
OPERADOR_ROLE_ID="$(role_id_by_name "$ROLES_BODY" "OPERADOR")"

if [ -n "$CLIENTE_ROLE_ID" ] && [ -n "$OPERADOR_ROLE_ID" ]; then
  check "Roles CLIENTE y OPERADOR disponibles" 1
else
  check "Roles CLIENTE y OPERADOR disponibles" 0 "no se encontraron los roles"
fi

if [ -n "$CLIENTE_ROLE_ID" ] && [ -n "$OPERADOR_ROLE_ID" ]; then
  DUAL_CEDULA="1799999999"

  api GET "/users/cedula/$DUAL_CEDULA" "$ADMIN_TOKEN"

  if [ "$HTTP_STATUS" = "200" ]; then
    DUAL_ID="$(jget "$HTTP_BODY" "id")"
    DUAL_USERNAME="$(jget "$HTTP_BODY" "username")"
    echo "INFO  Usuario dual existente: $DUAL_USERNAME"
  else
    DUAL_BODY="$(printf '{"cedula":"%s","nombres":"Dual","apellidos":"Role","fechaNacimiento":"1995-05-05","email":"dual.role@secureshop.ec","telefono":"0999999999","roleId":"%s"}' "$DUAL_CEDULA" "$CLIENTE_ROLE_ID")"
    api POST "/users" "$ADMIN_TOKEN" "$DUAL_BODY"
    expect "admin crea usuario CLIENTE dual -> 201" 201
    DUAL_ID="$(jget "$HTTP_BODY" "id")"
    DUAL_USERNAME="$(jget "$HTTP_BODY" "username")"
  fi

  if [ -n "$DUAL_ID" ]; then
    api POST "/user-roles" "$ADMIN_TOKEN" "$(printf '{"userId":"%s","roleId":"%s"}' "$DUAL_ID" "$OPERADOR_ROLE_ID")"
    case "$HTTP_STATUS" in
      200|201|409) check "usuario dual obtiene rol OPERADOR" 1 ;;
      *) check "usuario dual obtiene rol OPERADOR" 0 "estado: $HTTP_STATUS $HTTP_BODY" ;;
    esac

    api POST "/user-roles" "$ADMIN_TOKEN" "$(printf '{"userId":"%s","roleId":"%s"}' "$DUAL_ID" "$CLIENTE_ROLE_ID")"
    case "$HTTP_STATUS" in
      200|201|409) check "usuario dual posee rol CLIENTE" 1 ;;
      *) check "usuario dual posee rol CLIENTE" 0 "estado: $HTTP_STATUS $HTTP_BODY" ;;
    esac

    # La contrasena inicial de un usuario creado por API es su cedula.
    DUAL_TOKEN="$(get_token "$DUAL_USERNAME" "$DUAL_CEDULA")"
    [ -n "$DUAL_TOKEN" ] && C=1 || C=0
    check "login usuario dual (CLIENTE + OPERADOR)" "$C"

    if [ -n "$DUAL_TOKEN" ]; then
      api POST "/orders" "$DUAL_TOKEN" "$ORDER_BODY"
      expect "usuario dual crea su propia orden -> 201" 201
      DUAL_ORDER_ID="$(jget "$HTTP_BODY" "id")"

      if [ -n "$DUAL_ORDER_ID" ]; then
        api PATCH "/orders/$DUAL_ORDER_ID/status" "$DUAL_TOKEN" '{"estado":"APROBADA"}'
        expect "usuario dual auto-aprobacion -> 403 (SoD)" 403
      else
        check "usuario dual auto-aprobacion -> 403 (SoD)" 0 "no se obtuvo id de la orden dual"
      fi
    fi
  else
    check "usuario dual creado/disponible" 0 "sin id de usuario"
  fi
fi

# ----------------------------------------------------------
# RestricciÃ³n directa BD mediante postgres_fdw
# ----------------------------------------------------------
echo ""
echo "[fdw] restriccion directa en order_db"

FDW_OUTPUT="$(docker compose exec -T orders-postgres psql -U order_app -d order_db -v VERBOSITY=verbose < database/test-fdw-security.sql 2>&1 || true)"
printf '%s' "$FDW_OUTPUT" | grep -Eq '23503|usuario .* no existe|no existe o estÃ¡ inactivo en user_db' && FDW_23503=1 || FDW_23503=0
printf '%s' "$FDW_OUTPUT" | grep -Eq '23514|Stock insuficiente|no existe o estÃ¡ inactivo en product_db' && FDW_23514=1 || FDW_23514=0
check "FDW rechaza usuario inexistente (23503)" "$FDW_23503"
check "FDW rechaza producto inexistente/stock (23503/23514)" "$FDW_23514"

PRODUCT_FOR_STOCK_TEST="$(docker compose exec -T orders-postgres psql -U order_app -d order_db -tAc 'SELECT id::text FROM public.fdw_products WHERE estado = TRUE AND fecha_eliminacion IS NULL ORDER BY id LIMIT 1;' 2>/dev/null | tr -d '[:space:]')"
if [ -n "$PRODUCT_FOR_STOCK_TEST" ]; then
  STOCK_OUTPUT="$(docker compose exec -T orders-postgres psql -U order_app -d order_db -v ON_ERROR_STOP=0 -v VERBOSITY=verbose -c "INSERT INTO public.order_items (order_id, product_id, cantidad, precio_unitario, subtotal) VALUES ('00000000-0000-4000-8000-000000000001', '$PRODUCT_FOR_STOCK_TEST', 999999, 1.00, 999999.00);" 2>&1 || true)"
  printf '%s' "$STOCK_OUTPUT" | grep -Eq '23514|Stock insuficiente' && STOCK_23514=1 || STOCK_23514=0
  check "FDW rechaza stock insuficiente (23514)" "$STOCK_23514"
else
  check "FDW rechaza stock insuficiente (23514)" 0 "no se encontrÃ³ producto activo remoto"
fi

# ----------------------------------------------------------
# Resumen
# ----------------------------------------------------------
echo ""
echo "=============================================================="
echo " RESULTADO: $PASS PASS / $FAIL FAIL"
echo "=============================================================="

[ "$FAIL" -gt 0 ] && exit 1
exit 0
