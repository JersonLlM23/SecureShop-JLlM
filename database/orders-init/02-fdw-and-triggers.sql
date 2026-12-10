-- ============================================================
-- SecureShop - order_db: postgres_fdw y Triggers PL/pgSQL
-- Integridad referencial distribuida en tiempo real
-- ============================================================

\getenv users_db_user USERS_DB_USER
\getenv users_db_password USERS_DB_PASSWORD
\getenv products_db_user PRODUCTS_DB_USER
\getenv products_db_password PRODUCTS_DB_PASSWORD
\getenv users_db_name USERS_DB_NAME
\getenv products_db_name PRODUCTS_DB_NAME

-- 1. Servidores forÃ¡neos hacia user_db y product_db
CREATE SERVER IF NOT EXISTS users_server
  FOREIGN DATA WRAPPER postgres_fdw
  OPTIONS (host 'users-postgres', port '5432', dbname :'users_db_name');

CREATE SERVER IF NOT EXISTS products_server
  FOREIGN DATA WRAPPER postgres_fdw
  OPTIONS (host 'products-postgres', port '5432', dbname :'products_db_name');

-- 2. Mapeo de credenciales para el propietario y el rol de aplicaciÃ³n
DROP USER MAPPING IF EXISTS FOR CURRENT_USER SERVER users_server;

CREATE USER MAPPING FOR CURRENT_USER
  SERVER users_server
  OPTIONS (user :'users_db_user', password :'users_db_password');

DROP USER MAPPING IF EXISTS FOR CURRENT_USER SERVER products_server;

CREATE USER MAPPING FOR CURRENT_USER
  SERVER products_server
  OPTIONS (user :'products_db_user', password :'products_db_password');

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'orders_service_role') THEN
    EXECUTE 'DROP USER MAPPING IF EXISTS FOR orders_service_role SERVER users_server';
    EXECUTE 'CREATE USER MAPPING FOR orders_service_role SERVER users_server OPTIONS (user ''PLACEHOLDER'', password ''PLACEHOLDER'')';
  END IF;
END
$$;

ALTER USER MAPPING FOR orders_service_role SERVER users_server
  OPTIONS (SET user :'users_db_user', SET password :'users_db_password');

DROP USER MAPPING IF EXISTS FOR orders_service_role SERVER products_server;
CREATE USER MAPPING FOR orders_service_role
  SERVER products_server
  OPTIONS (user :'products_db_user', password :'products_db_password');

-- 3. Tablas forÃ¡neas en el esquema public de order_db
DROP FOREIGN TABLE IF EXISTS public.fdw_users;

CREATE FOREIGN
TABLE public.fdw_users (
    id UUID NOT NULL,
    username VARCHAR NOT NULL,
    estado BOOLEAN NOT NULL,
    fecha_eliminacion TIMESTAMP NULL
) SERVER users_server OPTIONS (
    schema_name 'public',
    table_name 'users'
);

DROP FOREIGN TABLE IF EXISTS public.fdw_products;

CREATE FOREIGN
TABLE public.fdw_products (
    id UUID NOT NULL,
    nombre VARCHAR NOT NULL,
    precio NUMERIC(12, 2) NOT NULL,
    stock INTEGER NOT NULL,
    estado BOOLEAN NOT NULL,
    fecha_eliminacion TIMESTAMP NULL
) SERVER products_server OPTIONS (
    schema_name 'public',
    table_name 'products'
);

-- Permisos FDW para el rol de aplicaciÃ³n (si se conecta con este rol)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'orders_service_role') THEN
    EXECUTE 'GRANT USAGE ON FOREIGN SERVER users_server TO orders_service_role';
    EXECUTE 'GRANT USAGE ON FOREIGN SERVER products_server TO orders_service_role';
    EXECUTE 'GRANT SELECT ON TABLE public.fdw_users TO orders_service_role';
    EXECUTE 'GRANT SELECT ON TABLE public.fdw_products TO orders_service_role';
  END IF;
END
$$;

-- 4. FunciÃ³n Trigger: validar existencia y estado activo del usuario
CREATE OR REPLACE FUNCTION public.fn_validar_usuario_orden()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_exists BOOLEAN := FALSE;
BEGIN
  EXECUTE '
    SELECT EXISTS (
      SELECT 1
      FROM public.fdw_users u
      WHERE u.id = $1
        AND u.estado = TRUE
        AND u.fecha_eliminacion IS NULL
    )
  '
  INTO v_user_exists
  USING NEW.user_id;

  IF NOT COALESCE(v_user_exists, FALSE) THEN
    RAISE EXCEPTION 'INTEGRIDAD_BD_VIOLADA: El usuario % no existe o estÃ¡ inactivo en user_db (CWE-20/CWE-284)',
      NEW.user_id
      USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_usuario_orden ON public.orders;

CREATE TRIGGER trg_validar_usuario_orden
  BEFORE INSERT OR UPDATE OF user_id ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_validar_usuario_orden();

-- 5. FunciÃ³n Trigger: validar producto activo y stock disponible
CREATE OR REPLACE FUNCTION public.fn_validar_producto_detalle_orden()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_producto_activo BOOLEAN := FALSE;
  v_stock_suficiente BOOLEAN := FALSE;
BEGIN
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

  IF NOT COALESCE(v_producto_activo, FALSE) THEN
    RAISE EXCEPTION 'INTEGRIDAD_BD_VIOLADA: El producto % no existe o estÃ¡ inactivo en product_db',
      NEW.product_id
      USING ERRCODE = '23503';
  END IF;

  IF NOT COALESCE(v_stock_suficiente, FALSE) THEN
    RAISE EXCEPTION 'INTEGRIDAD_BD_VIOLADA: Stock insuficiente para producto % (cantidad solicitada: %)',
      NEW.product_id,
      NEW.cantidad
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_producto_detalle_orden ON public.order_items;

CREATE TRIGGER trg_validar_producto_detalle_orden
  BEFORE INSERT OR UPDATE OF product_id, cantidad ON public.order_items
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_validar_producto_detalle_orden();