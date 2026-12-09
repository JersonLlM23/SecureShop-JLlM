-- ============================================================
-- SecureShop - Script de Verificación Rápida (Defensa)
-- Ejecutar en orders-postgres contra la base de datos order_db:
--   docker compose exec -T orders-postgres psql -U order_app -d order_db < database/test-fdw-security.sql
-- ============================================================

-- ------------------------------------------------------------
-- PRUEBA 1: Rechazo de orden con user_id inexistente en user_db
-- Prerrequisito: users-postgres en ejecución con la tabla public.users creada.
-- Resultado esperado: ERROR: INTEGRIDAD_BD_VIOLADA: El usuario 00000000-0000-4000-8000-000000000999
--                     no existe o está inactivo en user_db (CWE-20/CWE-284) (SQLSTATE 23503)
-- ------------------------------------------------------------
INSERT INTO public.orders (user_id, estado, total)
VALUES ('00000000-0000-4000-8000-000000000999', 'PENDIENTE', 100.00);

-- ------------------------------------------------------------
-- PRUEBA 2: Rechazo de ítem de orden con product_id inexistente en product_db
-- Nota: El trigger BEFORE INSERT en order_items se ejecuta antes de validar
--       la llave foránea local order_id, por lo que bloquea el product_id inválido
--       directamente a nivel del motor PostgreSQL.
-- Prerrequisito: products-postgres en ejecución con la tabla public.products creada.
-- Resultado esperado: ERROR: INTEGRIDAD_BD_VIOLADA: El producto 00000000-0000-4000-8000-000000000888
--                     no existe o está inactivo en product_db (SQLSTATE 23503)
-- ------------------------------------------------------------
INSERT INTO public.order_items (order_id, product_id, cantidad, precio_unitario, subtotal)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000888',
  1,
  50.00,
  50.00
);
