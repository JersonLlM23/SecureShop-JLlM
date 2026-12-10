-- ============================================================
-- SecureShop - order_db: Extensiones y Esquema Base
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE EXTENSION IF NOT EXISTS postgres_fdw;

CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4 (),
    user_id UUID NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE' CONSTRAINT chk_orders_estado CHECK (
        estado IN (
            'PENDIENTE',
            'APROBADA',
            'RECHAZADA',
            'CANCELADA'
        )
    ),
    total NUMERIC(12, 2) NOT NULL DEFAULT 0 CONSTRAINT chk_orders_total CHECK (total >= 0),
    aprobado_por UUID NULL,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders (user_id);

CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4 (),
    order_id UUID NOT NULL CONSTRAINT fk_order_items_order REFERENCES public.orders (id) ON DELETE CASCADE,
    product_id UUID NOT NULL,
    cantidad INTEGER NOT NULL CONSTRAINT chk_order_items_cantidad CHECK (cantidad > 0),
    precio_unitario NUMERIC(12, 2) NOT NULL CONSTRAINT chk_order_items_precio_unitario CHECK (precio_unitario > 0),
    subtotal NUMERIC(12, 2) NOT NULL CONSTRAINT chk_order_items_subtotal CHECK (subtotal > 0),
    CONSTRAINT uq_order_items_order_product UNIQUE (order_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items (product_id);

-- Tabla append-only para trazabilidad y no repudio (CWE-778)
CREATE TABLE IF NOT EXISTS public.order_audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4 (),
    order_id UUID NOT NULL,
    actor_user_id UUID NOT NULL,
    accion VARCHAR(50) NOT NULL,
    estado_anterior VARCHAR(20),
    estado_nuevo VARCHAR(20),
    request_id VARCHAR(100),
    fecha_evento TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_audit_logs_order_id ON public.order_audit_logs (order_id);

-- ============================================================
-- Roles y Permisos
-- ============================================================

-- Rol de solo aplicaciÃƒÂ³n, sin permisos de acceso directo a tablas
CREATE ROLE app_user NOINHERIT;

-- Revocar acceso pÃƒÂºblico a las tablas de auditorÃƒÂ­a
REVOKE ALL ON public.order_audit_logs FROM PUBLIC;

REVOKE ALL ON public.order_items FROM PUBLIC;

REVOKE ALL ON public.orders FROM PUBLIC;

-- Asignar permisos al rol de aplicaciÃƒÂ³n
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

GRANT
SELECT,
INSERT
,
UPDATE,
DELETE ON ALL TABLES IN SCHEMA public TO app_user;

-- Permitir que el rol de aplicaciÃƒÂ³n pueda seleccionar en las tablas de auditorÃƒÂ­a
GRANT SELECT ON public.order_audit_logs TO app_user;

-- Permitir que el rol de aplicaciÃƒÂ³n pueda insertar, actualizar y eliminar en las tablas de auditorÃƒÂ­a
GRANT INSERT , UPDATE, DELETE ON public.order_audit_logs TO app_user;

\getenv orders_service_password ORDERS_SERVICE_PASSWORD
\if :{?orders_service_password}
\else
\set orders_service_password 'Order_Service_2026_SecurePass!'
\endif

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'orders_service_role') THEN
    EXECUTE 'CREATE ROLE orders_service_role LOGIN';
  END IF;
END
$$;

ALTER ROLE orders_service_role LOGIN;

-- La contraseÃƒÂ±a se entrega mediante la variable de entorno de demostraciÃƒÂ³n/deployment.
ALTER ROLE orders_service_role PASSWORD :'orders_service_password';

DO $$ BEGIN EXECUTE format('GRANT CONNECT ON DATABASE %I TO orders_service_role', current_database()); END $$;
GRANT USAGE ON SCHEMA public TO orders_service_role;

GRANT SELECT, INSERT, UPDATE ON TABLE public.orders TO orders_service_role;

GRANT
SELECT,
INSERT
,
UPDATE ON
TABLE public.order_items TO orders_service_role;

GRANT
SELECT,
INSERT
    ON
TABLE public.order_audit_logs TO orders_service_role;

REVOKE
UPDATE,
DELETE,
TRUNCATE ON
TABLE public.order_audit_logs
FROM orders_service_role;

REVOKE ALL ON TABLE public.order_audit_logs FROM PUBLIC;