{
"identifier": "admin",
"password": "AdminSeguro2026!"
}

CWE-284
/api/v1/users/internal/{id}
00000000-0000-4000-8000-000000000001

/api/v1/products

{
"nombre": "Test Operador",
"descripcion": "Bloqueado",
"precio": 50,
"stock": 5,
"categoryId": "UUID"
}

{
"identifier": "operador",
"password": "OperadorSeguro2026!"
}

{
"nombre": "Test Operador",
"descripcion": "Audífonos de prueba",
"precio": 50,
"stock": 5,
"categoryId": "UUID"
}

/api/v1/products

/api/v1/orders

{
"items": [
{
"productId": "UUID",
"cantidad": 1,
"precio": 0.01
}
]
}

400

/api/v1/orders/{id}/status
{"estado": "APROBADA"} - 403 Forbidden

---

BEFORE INSERT OR UPDATE
role_audit_logs

insertar SQL una orden con un user_id que no existe en user_db
docker exec -it orders-postgres psql -U order_app -d order_db -c "INSERT INTO public.orders (user_id, estado, total) VALUES ('00000000-0000-4000-8000-000000000999', 'PENDIENTE', 100);"

insertar un detalle de orden con un product_id inexistente
docker exec -it orders-postgres psql -U order_app -d order_db -c "INSERT INTO public.order_items (order_id, product_id, cantidad, precio_unitario, subtotal) VALUES ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000888', 1, 50, 50);"

tablas foráneas
docker exec -it orders-postgres psql -U order_app -d order_db -c "SELECT id, username, estado FROM public.fdw_users;"

docker exec -it orders-postgres psql -U order_app -d order_db -c "SELECT id, nombre, precio, stock FROM public.fdw_products;"

# Auditoría de asignación/revocación de roles (user_db)

docker exec -it users-postgres psql -U user_app -d user_db -c "SELECT accion, actor_user_id, target_user_id, role_id, fecha_evento FROM public.role_audit_logs ORDER BY fecha_evento DESC LIMIT 5;"

# Auditoría de órdenes (order_db)

docker exec -it orders-postgres psql -U order_app -d order_db -c "SELECT order_id, actor_user_id, accion, estado_anterior, estado_nuevo, fecha_evento FROM public.order_audit_logs ORDER BY fecha_evento DESC LIMIT 5;"

Windows:
powershell -ExecutionPolicy Bypass -File .\scripts\verify-secureshop.ps1

Linux:
./scripts/verify-secureshop.sh
