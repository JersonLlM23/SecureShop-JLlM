Evidencia comprobada
Arquitectura real implementada: El proyecto no implementa aún una arquitectura distribuida de múltiples microservicios. En el repositorio únicamente existe un servicio funcional aislado llamado ms-users (user-service), construido como una API REST modular monolítica en NestJS 12 con persistencia en PostgreSQL 18 (ms-users/package.json, ms-users/src/app.module.ts).
Estado del repositorio y ramas Git:
El directorio raíz únicamente contiene README.md y la carpeta ms-users.
La rama main solo contiene README.md; el código fuente reside en la rama actual ms-users-nestjs (último commit e84dcf7 microservicio ms-users).
Alcance real frente al diseño original:
De los cuatro componentes backend del diseño original (API Gateway, User Service, Product Service, Order Service), solo ms-users (User Service) tiene código fuente.
Internamente, ms-users sí está estructurado con separación modular (Auth, Users, Roles, UserRoles, Modulos, Menus) y excede el alcance original de User Service al incorporar autenticación JWT, control de acceso basado en roles (RBAC), módulos y menús jerárquicos dinámicos.
No existen implementaciones, contenedores ni configuraciones para API Gateway, Product Service, Order Service, colas de mensajes ni comunicación entre microservicios.
Inferencia
La presencia de variables como TRUST_PROXY y JWT_AUDIENCE=secure-shop-api en example.env.dist, junto con comentarios en taller.md sobre correlación de X-Request-Id con futuros API Gateway, Product Service y Order Service, indica que el proyecto se encuentra en una primera fase centrada en el servicio de identidad y usuarios, con ganchos preparatorios pero sin los demás servicios construidos.
2. Estructura del proyecto y distribución de componentes
Estructura observada en disco

No existen carpetas node_modules ni .env creadas en el workspace. La distribución completa de archivos relevantes es:

Raíz del repositorio:
README.md: descripción general del caso de estudio SecureShop.
ms-users/: único componente ejecutable del repositorio.
Configuración, despliegue y documentación dentro de ms-users/:
package.json, tsconfig.json, nest-cli.json, .oxlintrc.json, vitest.config.ts, vitest.config.e2e.ts.
Dockerfile: build multi-etapa con node:24-bookworm-slim, usuario no privilegiado node, expone puerto 3001.
docker-compose.yml: define únicamente el servicio postgres (postgres:18-alpine, contenedor users-postgres, red users-network, volumen users_postgres_data, puerto ligado a 127.0.0.1:${DB_PORT:-5432}:5432). No levanta la aplicación NestJS ni otros servicios.
example.env.dist: plantilla de variables de entorno (PORT=3001, DB_*, RATE_LIMIT_*, JWT_*, CORS_ORIGINS, TRUST_PROXY).
info/: documentación de talleres y guías (endpoints.md, guia-endpoints.md, taller.md, taller-jwt.md).
Código fuente en ms-users/src/:
Núcleo y configuración: main.ts, app.module.ts, app.controller.ts, app.service.ts, env.schema.ts.
Transversales (common/): pagination-query.dto.ts, all-exceptions.filter.ts, request-id.middleware.ts, cedula.pipe.ts.
Módulos de dominio (todos dentro del mismo proceso NestJS):
src/auth/ (auth.module.ts, controlador, servicio, estrategia JWT, guards JwtAuthGuard y RolesGuard, decoradores).
src/users/ (users.module.ts, controlador, servicio, entidad User, 5 DTOs).
src/roles/ (roles.module.ts, controlador, servicio, entidad Role, 2 DTOs).
src/user-roles/ (user-roles.module.ts, controlador, servicio, entidad UserRole, 2 DTOs).
src/modulos/ (modulos.module.ts, ModulosController, RoleModulosController, servicios, entidades Modulo y RoleModulo, 3 DTOs).
src/menus/ (menus.module.ts, MenusController, MyMenusController, servicio, entidad Menu, DTOs).
Siembra de BD (database/): seed.ts, seed-administracion.ts.
Pruebas: app.controller.spec.ts y app.e2e-spec.ts (plantillas iniciales desactualizadas respecto al código real).
3. Inventario de microservicios identificados

Solo existe 1 microservicio implementado en todo el repositorio:

Nombre / Carpeta	Identificador en código	Responsabilidad real	Stack tecnológico	Estado de independencia
ms-users (ms-users/)	name: "user-service" (package.json), service: 'user-service' (app.controller.ts)	Gestión administrativa de usuarios, autenticación JWT (login/logout/me), gestión de roles, asignación usuario-rol, gestión de módulos y menús de navegación por rol.	TypeScript ^6.0.2, Node.js 24, NestJS ^12.0.1 (platform-express), TypeORM ^1.1.2, PostgreSQL 18 (pg ^8.23.1), passport-jwt, argon2 ^0.45.1, class-validator, zod ^4.6.7, @nestjs/throttler ^6.7.1, @nestjs/swagger ^12.0.2, Vitest ^4.1.2.	Independiente como único servicio existente: tiene su propia BD user_db (example.env.dist), su propio Dockerfile y docker-compose.yml. No realiza llamadas HTTP ni comparte código con otros microservicios porque no existen otros servicios en el repo.

Nota sobre servicios no existentes: No existen directorios ni archivos para API Gateway, Product Service ni Order Service. Los submódulos auth, users, roles, user-roles, modulos y menus no son microservicios separados, sino módulos internos NestJS ejecutándose en el mismo proceso y sobre la misma base de datos user_db (conectados mediante inyección de dependencias de NestJS y llaves foráneas en TypeORM).

4. Endpoints y funcionalidades de cada servicio
Microservicio identificado: ms-users (user-service)

Todos los endpoints están bajo el prefijo global /api y versionado URI por defecto v1 configurado en main.ts: base http://localhost:3001/api/v1. Swagger se expone en /docs cuando NODE_ENV !== 'production' (main.ts).

A. Salud del servicio (AppController)
Archivo: app.controller.ts
GET /api/v1/health (AppController.health): @Public(). Devuelve { status: 'ok', service: 'user-service', timestamp }. Observación: No consulta ni verifica la conexión a PostgreSQL; reporta 'ok' aunque la BD esté caída.
B. Autenticación (AuthModule)
Controlador / Servicio: auth.controller.ts, auth.service.ts
Dependencias internas: UsersModule (UsersService.findForAuthentication, findActiveWithRoles, incrementTokenVersion).
Endpoints:
POST /api/v1/auth/login (AuthController.login): @Public(), 200 OK, @Throttle(5 req / 60s). Valida LoginDto (identifier como username o email, password). Verifica hash Argon2id (con dummyHash generado en onModuleInit para mitigar enumeración por tiempo). Firma JWT HS256 con { sub, username, tokenVersion, typ: 'access' } (sin roles en el token) y devuelve { accessToken, tokenType: 'Bearer', expiresIn, user: { id, username, email, roles } }.
GET /api/v1/auth/me (AuthController.me): requiere JWT (cualquier rol). Retorna request.user (AuthenticatedUser: { userId, username, email, roles }).
POST /api/v1/auth/logout (AuthController.logout): requiere JWT, 204 No Content. Incrementa users.token_version en PostgreSQL para invalidar tokens emitidos previamente.
C. Gestión de usuarios (UsersModule)
Controlador / Servicio / Entidad: users.controller.ts, users.service.ts, user.entity.ts
Persistencia: Tabla users en PostgreSQL. Índices únicos en cedula, username, email, telefono; constraints CHECK de 10 dígitos en cedula y telefono; @VersionColumn(), @CreateDateColumn(), @UpdateDateColumn(), @DeleteDateColumn() (fecha_eliminacion para soft delete); token_version.
Validaciones: DTOs con class-validator (create-user.dto.ts, update-user.dto.ts, update-profile.dto.ts, reset-password.dto.ts, preview-username.dto.ts), CedulaPipe, ParseUUIDPipe({ version: '4' }), PaginationQueryDto (limit 1..100).
Endpoints:
POST /api/v1/users (UsersController.create): @Roles('ADMIN'), @Throttle(10 req / 60s). Crea usuario en transacción; genera username automáticamente a partir de nombres y apellidos (usernameBase + availableUsername); asigna dto.cedula como contraseña inicial hasheada con Argon2id (users.service.ts:69); opcionalmente inserta en user_roles si se envía roleId activo. No existe auto-registro público.
POST /api/v1/users/username-preview (UsersController.previewUsername): @Roles('ADMIN'), 200 OK. Previsualiza el username disponible generado.
GET /api/v1/users (UsersController.findAll): @Roles('ADMIN', 'OPERADOR'). Lista paginada (data, meta) ordenada por fechaCreacion DESC incluyendo userRoles.role.
GET /api/v1/users/cedula/:cedula (UsersController.findByCedula): @Roles('ADMIN', 'OPERADOR'). Valida 10 dígitos con CedulaPipe y retorna usuario con roles.
GET /api/v1/users/me (UsersController.profile): JWT sin @Roles. Devuelve perfil propio (username, nombres, apellidos, email, telefono, fechaNacimiento, avatar + roles) solo si estado = true.
PATCH /api/v1/users/me (UsersController.updateProfile): JWT sin @Roles. Permite al usuario autenticado actualizar sus propios datos básicos y avatar (Data URI JPEG base64 hasta 65536 chars o null).
GET /api/v1/users/:id (UsersController.findOne): @Roles('ADMIN', 'OPERADOR'). Busca por UUID v4 con relación userRoles.role.
GET /api/v1/users/:id/avatar (UsersController.avatar): @Roles('ADMIN', 'OPERADOR'). Retorna { avatar }.
PATCH /api/v1/users/:id (UsersController.update): @Roles('ADMIN'). Actualiza campos administrativos (UpdateUserDto, permite cambiar username y estado, omite cedula y roleId).
PATCH /api/v1/users/:id/password (UsersController.resetPassword): @Roles('ADMIN'), @Throttle(10 req / 60s), 204 No Content. Valida coincidencia password === confirmPassword (mín. 12 chars), hashea con Argon2id e incrementa token_version.
DELETE /api/v1/users/:id (UsersController.remove): @Roles('ADMIN'), 204 No Content. Ejecuta softDelete(id).
D. Roles (RolesModule) y Asignación Usuario-Rol (UserRolesModule)
Archivos: roles.controller.ts, roles.service.ts, role.entity.ts; user-roles.controller.ts, user-roles.service.ts, user-role.entity.ts.
Persistencia: Tablas roles (índice único rol, soft delete) y user_roles (PK compuesta user_id + role_id, onDelete: 'CASCADE').
Endpoints roles:
POST /api/v1/roles (@Roles('ADMIN'), @Throttle(20/60s)) — crea rol normalizado en mayúsculas (/^[A-Z0-9_]+$/).
GET /api/v1/roles (@Roles('ADMIN', 'OPERADOR')) — listado paginado ordenado por rol ASC.
GET /api/v1/roles/:id (@Roles('ADMIN', 'OPERADOR')) — consulta por UUID v4.
PATCH /api/v1/roles/:id (@Roles('ADMIN')) — actualiza rol.
DELETE /api/v1/roles/:id (@Roles('ADMIN'), 204) — softDelete(id).
Endpoints user-roles:
POST /api/v1/user-roles (@Roles('ADMIN'), @Throttle(20/60s)) — asigna roleId a userId.
GET /api/v1/user-roles/user/:userId (@Roles('ADMIN', 'OPERADOR')) — lista roles del usuario.
DELETE /api/v1/user-roles/:userId/:roleId (@Roles('ADMIN'), 204) — eliminación física (delete).
E. Módulos (ModulosModule) y Menús (MenusModule) (fuera del diseño original)
Archivos: modulos.controller.ts, role-modulos.controller.ts, menus.controller.ts, menus.service.ts.
Persistencia: Tablas modulos, role_modulos y menus (auto-referencia padre_id con detección de ciclos en MenusService.validateParent).
Endpoints modulos y roles/:roleId/modulos:
POST /api/v1/modulos (@Roles('ADMIN')), GET /api/v1/modulos (@Roles('ADMIN', 'OPERADOR')), GET /api/v1/modulos/:id (@Roles('ADMIN', 'OPERADOR')), PATCH /api/v1/modulos/:id (@Roles('ADMIN')), DELETE /api/v1/modulos/:id (@Roles('ADMIN'), soft delete).
POST /api/v1/roles/:roleId/modulos (@Roles('ADMIN')), GET /api/v1/roles/:roleId/modulos (@Roles('ADMIN', 'OPERADOR')), DELETE /api/v1/roles/:roleId/modulos/:moduloId (@Roles('ADMIN')).
Endpoints modulos/:moduloId/menus y menus:
GET /api/v1/modulos/:moduloId/menus (@Roles('ADMIN', 'OPERADOR')), GET /api/v1/modulos/:moduloId/menus/:id (@Roles('ADMIN', 'OPERADOR')), POST /api/v1/modulos/:moduloId/menus (@Roles('ADMIN')), PATCH /api/v1/modulos/:moduloId/menus/:id (@Roles('ADMIN')), DELETE /api/v1/modulos/:moduloId/menus/:id (@Roles('ADMIN'), impide borrar si tiene hijos).
GET /api/v1/menus/mis-roles (MyMenusController.findMyMenus, requiere JWT sin @Roles): construye el árbol jerárquico de menús activos por módulo para los roles activos del usuario autenticado.
5. Funcionamiento del API Gateway (y análisis de comunicación entre servicios)
Evidencia comprobada sobre el API Gateway
El API Gateway no existe en el código fuente. No hay ningún servicio proxy, enrutador, BFF ni configuración de Nginx/Kong/Traefik/NestJS Gateway en todo el repositorio.
En ms-users/README.md el cliente se conecta directamente al puerto del microservicio: http://localhost:3001/api/v1.
Lo único relacionado con un gateway futuro en el código es:
La variable opcional TRUST_PROXY en env.schema.ts y su lectura en main.ts (app.set('trust proxy', trustProxy)), comentada en example.env.dist: # Solamente configurar si existe un proxy/gateway confiable.
El middleware RequestIdMiddleware (request-id.middleware.ts), que acepta o genera X-Request-Id para trazabilidad futura.
Análisis de comunicación real entre servicios
Comunicación HTTP/REST externa: El cliente consume directamente a ms-users en :3001/api/v1/.... No cumple el flujo esperado Cliente → API Gateway → Microservicio correspondiente.
Comunicación interna entre microservicios (HTTP directo o síncrono): Inexistente (no hay clientes HTTP como @nestjs/axios, fetch hacia otros servicios ni SDKs gRPC/TCP en package.json ni en src/).
Colas de mensajes / comunicación asíncrona: Inexistente (no hay @nestjs/microservices, RabbitMQ, Kafka, Redis pub/sub ni webhooks).
Comunicación real observada: Únicamente comunicación interna en memoria entre módulos NestJS dentro de ms-users (por ejemplo AuthService → UsersService, UserRolesService → UsersService/RolesService, RoleModulosService → RolesService/ModulosService) y conexión TCP/SQL directa mediante TypeORM/pg hacia la instancia local de PostgreSQL (users-postgres).
6. Diagrama de arquitectura real mediante Mermaid

El siguiente diagrama refleja exclusivamente los componentes, protocolos y flujos verificados en el código fuente (incluyendo explícitamente los componentes del diseño original que hoy están ausentes):

7. Tabla comparativa entre diseño original e implementación actual
Resumen por componente arquitectónico
Componente	Diseño original	Implementación actual	Estado	Observaciones
API Gateway	Punto de entrada único HTTP/REST que recibe solicitudes del cliente y redirige a cada microservicio.	No existe código, configuración ni contenedor. Solo hay soporte pasivo TRUST_PROXY y X-Request-Id en ms-users.	Ausente	El cliente accede directamente a http://localhost:3001/api/v1.
User Service	Registrar usuarios, consultar usuarios, listar usuarios.	Implementado en ms-users con CRUD completo de usuarios, login/logout JWT, roles, user-roles, módulos y menús; registro restringido a ADMIN.	Implementado / Modificado	Supera el alcance original en seguridad y RBAC/menús, pero el registro difiere (solo admin y contraseña inicial = cédula).
Product Service	Registrar productos, consultar productos, listar productos, actualizar productos.	No existe servicio, repositorio ni entidades de productos.	Ausente	Solo existe un ejemplo de texto 'INVENTARIO' en create-modulo.dto.ts.
Order Service	Crear pedidos, consultar pedidos, listar pedidos.	No existe servicio, repositorio ni entidades de pedidos.	Ausente	Sin código ni contratos de integración en el repositorio.
Detalle por funcionalidad respecto al diseño original
Funcionalidad esperada	Clasificación	Evidencia y explicación técnica
Cliente → API Gateway → Servicios	No implementada	No existe Gateway; las peticiones llegan directo a ms-users (main.ts).
User Service: Registrar usuarios	Implementada de una manera diferente	Existe POST /api/v1/users (users.controller.ts), pero requiere rol ADMIN (no hay auto-registro público de clientes), autogenera el username y fija la contraseña inicial igual a la cedula (users.service.ts).
User Service: Consultar usuarios	Implementada completamente	Implementada por UUID (GET /api/v1/users/:id), por cédula (GET /api/v1/users/cedula/:cedula) y perfil propio (GET /api/v1/users/me, GET /api/v1/auth/me).
User Service: Listar usuarios	Implementada completamente	GET /api/v1/users con paginación validada (PaginationQueryDto: page, limit máx. 100) y relaciones userRoles.role (users.service.ts).
Product Service: Registrar / Consultar / Listar / Actualizar productos	No implementada	Ausente por completo en el repositorio.
Order Service: Crear / Consultar / Listar pedidos	No implementada	Ausente por completo en el repositorio.
8. Componentes y funcionalidades faltantes
A. Brechas frente al diseño original (obligatorias)
Componentes arquitectónicos faltantes:
API Gateway: falta el punto de entrada unificado, enrutamiento hacia microservicios, terminación centralizada o reenvío de autenticación/headers (X-Request-Id, X-Forwarded-For).
Product Service: falta todo el microservicio (catálogo, registro, consulta, listado y actualización de productos, más su persistencia independiente).
Order Service: falta todo el microservicio (creación, consulta y listado de pedidos, más su persistencia independiente).
Orquestación global: falta un docker-compose.yml en la raíz que integre los 4 componentes y sus bases de datos (el actual docker-compose.yml ni siquiera incluye al propio contenedor de ms-users).
Funcionalidades pendientes:
Todo el dominio de Productos y Pedidos.
Registro público de clientes (o flujo de onboarding de usuarios CLIENTE sin intervención de un ADMIN), si la plataforma web de comercio electrónico requiere que los compradores creen su cuenta.
Problemas de integración (preparación actual vs. arquitectura distribuida):
JWT sin roles y secreto simétrico (HS256): En auth.service.ts el token solo contiene { sub, username, tokenVersion, typ }. Como JwtStrategy consulta PostgreSQL de user_db en cada petición para obtener roles (jwt.strategy.ts), Product Service y Order Service no podrán autorizar por roles (ADMIN, OPERADOR, CLIENTE) ni verificar tokenVersion sin acoplarse a ms-users (mediante introspección/endpoint interno o compartiendo la BD, lo cual rompería el aislamiento de microservicios).
Inexistencia de flujo de validación inter-servicios: Order Service necesitará validar existencia/stock de productos y datos/estado de usuarios; actualmente no existe ningún cliente HTTP, contrato ni bus de eventos definido.
Inconsistencias entre el código, comentarios, documentación y pruebas:
Documentación desactualizada vs. código real: endpoints.md y guia-endpoints.md documentan POST /api/v1/users recibiendo username y password en el payload, pero create-user.dto.ts no incluye esos campos y el ValidationPipe global con forbidNonWhitelisted: true rechazaría esas peticiones con 400 Bad Request. Tampoco documentan los endpoints de me, avatar, username-preview, password, modulos ni menus.
Comentario contradictorio sobre synchronize: app.module.ts dice /* Secure by Design: nunca modificar automáticamente el esquema. */, pero inmediatamente debajo tiene synchronize: true.
Validación de entorno Zod vs NestJS validationSchema: app.module.ts pasa un esquema Zod (env.schema.ts) a validationSchema (opción diseñada en @nestjs/config para esquemas Joi con .validate(), a diferencia de validate: (cfg) => ...). Inferencia: la validación de variables de entorno al arranque podría fallar en tiempo de ejecución si @nestjs/config intenta invocar .validate() sobre el objeto Zod (no verificado en ejecución por falta de node_modules y restricción de no instalar dependencias).
Pruebas rotas/desactualizadas: app.controller.spec.ts llama a appController.getHello() (método inexistente en app.controller.ts) y app.e2e-spec.ts consulta GET / en lugar de GET /api/v1/health. Además, AppService (app.service.ts) y UpdateUserRoleDto (update-user-role.dto.ts) son código sin uso.
Dependencias arquitectónicas:
No hay dependencias hacia otros microservicios, pero internamente ms-users concentra autenticación, usuarios, roles, módulos y menús de UI en la misma base de datos (user_db). En particular, MenusModule y ModulosModule dependen directamente de RolesModule y consultan tablas administrativas (role_modulos) diseñadas para alimentar un frontend completo.
Elementos implementados de manera diferente a lo esperado:
User Service extendido a IAM + Menús de UI: Incluye Roles, UserRoles, Modulos, RoleModulos y Menus (con árboles para frontend PrimeNG/PrimeIcons como pi pi-fw ... y rutas /roles/ADMIN?seccion=... en seed-administracion.ts), además de no permitir registro libre de usuarios.
B. Mejoras arquitectónicas opcionales (no exigidas por el diseño original base)
Migración de firma JWT simétrica (HS256) a asimétrica (RS256/EdDSA) con endpoint JWKS para verificación descentralizada en el API Gateway y demás microservicios.
Bus de eventos asíncrono (RabbitMQ/Kafka) para propagación de eventos de usuario desactivado/eliminado o pedidos.
Migraciones explícitas de TypeORM en lugar de synchronize: true.
Health check profundo (@nestjs/terminus) verificando conectividad real a PostgreSQL.
9. Análisis preliminar de seguridad

A continuación se documentan los controles existentes y las debilidades observadas en ms-users (único componente existente):

Área de seguridad	Mecanismo implementado (evidencia)	Debilidades / Riesgos preliminares identificados
Autenticación	JWT HS256 vía @nestjs/jwt y passport-jwt (auth.module.ts). Expiración corta (900 s por defecto), validación de iss, aud y typ: 'access'. Hashing de contraseñas con Argon2id. Mitigación de timing attacks en login mediante dummyHash y respuesta genérica 'Credenciales inválidas' (auth.service.ts). Revocación inmediata por tokenVersion en POST /auth/logout.	1) Contraseña inicial predecible: UsersService.create usa data.cedula como contraseña inicial (users.service.ts), sin flag de cambio obligatorio en primer login y sin endpoint para que el propio usuario cambie su contraseña (PATCH /users/:id/password exige @Roles('ADMIN')).
2) Secreto simétrico HS256: Si se comparte JWT_SECRET con futuros servicios, cualquiera de ellos puede firmar tokens arbitrarios.
3) Sin refresh tokens ni política de bloqueo temporal de cuenta tras fallos reiterados más allá del throttle por IP.
Autorización	Guard global JwtAuthGuard (default-deny; solo @Public() en GET /health y POST /auth/login) + guard global RolesGuard (app.module.ts). Los roles se consultan en PostgreSQL en cada petición (findActiveWithRoles), reflejando revocaciones al instante.	1) Escalación horizontal administrativa: Cualquier usuario con rol ADMIN puede resetear la contraseña (PATCH /users/:id/password) o modificar/eliminar (PATCH/DELETE /users/:id) a cualquier otro ADMIN.
2) Asignación sobre usuarios/roles inactivos: UserRolesService.create (user-roles.service.ts) solo verifica exists() sin comprobar estado = true.
3) Acceso de OPERADOR: Puede listar y consultar cualquier usuario por UUID o cédula (GET /users, GET /users/:id, GET /users/cedula/:cedula) incluyendo PII (cédula, fechaNacimiento, teléfono, email).
Gestión de roles y permisos	Modelo User ↔ UserRole ↔ Role y Role ↔ RoleModulo ↔ Modulo → Menu. RolesGuard normaliza a mayúsculas (toUpperCase()).	En MenusService.forRoles (menus.service.ts), el JOIN filtra rol.estado = TRUE y modulo.estado = TRUE, pero no añade explícitamente rol.fechaEliminacion IS NULL ni modulo.fechaEliminacion IS NULL en el predicado del join; además compara rol.rol IN (:...roles) sin normalizar mayúsculas como RolesGuard.
Validación de entradas	ValidationPipe global con whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true, transform: true (main.ts). Regex estrictas en cédula, teléfono, código de módulo, URL relativa/HTTPS en imagenUrl, URL relativa en Menu, Data URI JPEG en avatar (MaxLength(65536)), UUID v4 en parámetros y paginación acotada (max: 100).	1) CedulaPipe y CreateUserDto validan solo 10 dígitos numéricos (/^[0-9]{10}$/), sin dígito verificador ecuatoriano.
2) PATCH /users/:id permite que un ADMIN modifique manualmente username, pero en UpdateUserDto (update-user.dto.ts) no valida unicidad previa sino por excepción SQL 23505.
3) ValidationPipe desactiva mensajes de detalle solo si NODE_ENV === 'production'.
Manejo de errores y excepciones	AllExceptionsFilter global (all-exceptions.filter.ts) oculta trazas/detalles de excepciones no HTTP devolviendo 'Internal server error', registra stack solo en errores >= 500, e incluye requestId en la respuesta. ClassSerializerInterceptor global refuerza @Exclude() sobre passwordHash.	En desarrollo/no-producción (o si no se fija NODE_ENV=production en Docker), los mensajes de HttpException y errores de validación detallan reglas de DTOs. Adicionalmente, AllExceptionsFilter devuelve request.url en la respuesta sin sanitizar, y si un ConflictException ocurre por violación 23505 en UsersService, el mensaje genérico protege qué campo colisionó (positivo), salvo en updateProfile donde indica 'El correo o teléfono ya está en uso'.
Credenciales y variables de entorno	No hay .env subido al repo; solo example.env.dist con placeholders. env.schema.ts define JWT_SECRET mín. 32 chars y DB_PASSWORD mín. 12 chars.	1) docker-compose.yml exige variables DB, pero ms-users carga validationSchema: envSchema con Zod en lugar de validate (riesgo de falla o evasión de validación de env al arrancar).
2) seed.ts contiene la contraseña hardcodeada 'ClaveSegura2026!' para los 5 usuarios iniciales (seed.ts).
3) synchronize: true habilitado en TypeOrmModule (app.module.ts).
Exposición de endpoints y superficie	Rate limiting global (ThrottlerGuard, 100 req/60s por defecto) y específico en POST /auth/login (5/60s), POST /users (10/60s), PATCH /users/:id/password (10/60s), POST /roles y POST /user-roles (20/60s). Encabezados con app.useSecurityHeaders().	1) Swagger (/docs) y logs detallados de URLs están activos siempre que NODE_ENV !== 'production' (main.ts); el Dockerfile no define ENV NODE_ENV=production, por lo que un despliegue directo con Docker dejaría /docs expuesto.
2) Exposición directa sin API Gateway: ms-users atiende directamente en :3001 sin capa perimetral ni WAF.
3) TRUST_PROXY vacío: si se coloca detrás de un proxy/gateway sin configurarlo, el rate limiting aplicará por IP del proxy y no del cliente real.
Configuración de CORS	Restrictivo en main.ts: orígenes explícitos desde CORS_ORIGINS (default http://localhost:3000), métodos limitados (GET, POST, PATCH, DELETE), cabeceras explícitas, credentials: false.	Adecuada para entorno actual; sin embargo, si CORS_ORIGINS incluye comodines o múltiples orígenes mal configurados no hay validación de formato de URL en env.schema.ts (solo z.string()).
Comunicación segura entre servicios	DB_SSL soportado con rejectUnauthorized: true (app.module.ts).	1) DB_SSL viene en false por defecto en example.env.dist y env.schema.ts.
2) El servidor NestJS escucha en HTTP plano (sin TLS; depende de un gateway/reverse proxy inexistente).
3) No hay comunicación inter-servicios implementada ni mecanismos mTLS/firmas servicio-a-servicio.
10. Conclusiones y recomendaciones
Conclusiones
Diagnóstico fiel: El repositorio SecureShop-JLlM implementa únicamente 1 de los 4 componentes de la arquitectura original: ms-users (User Service). No existen el API Gateway, el Product Service ni el Order Service, ni comunicación entre microservicios.
Madurez desigual: Mientras que la arquitectura distribuida del sistema completo está en etapa inicial (solo ms-users existe), la implementación interna de ms-users tiene una base sólida de controles defensivos en NestJS (Argon2id, tokenVersion, RBAC respaldado en BD, ValidationPipe estricto, AllExceptionsFilter, ThrottlerGuard, RequestIdMiddleware).
Desalineación crítica para la siguiente fase: Existen contradicciones importantes que deben resolverse antes o durante la expansión y auditoría de seguridad: la creación de usuarios usando la cédula como contraseña inicial, synchronize: true en TypeORM, la ausencia de NODE_ENV=production en el Dockerfile, el diseño de JWT sin roles (que dificulta la autorización descentralizada en futuros microservicios) y documentación en info/ desactualizada frente a los DTOs reales.
Recomendaciones (accionables para las siguientes fases)
Completar los componentes faltantes de la arquitectura original:
Implementar Product Service, Order Service y el API Gateway como proyectos/contenedores independientes con sus propias bases de datos, e incorporar un docker-compose.yml raíz para orquestar todos los servicios (incluido el contenedor de ms-users, no solo PostgreSQL).
Definir la estrategia de autenticación/autorización distribuida antes de crear Product Service y Order Service:
Decidir si el API Gateway validará el JWT contra ms-users (introspección/caché de tokenVersion y roles) o si ms-users emitirá JWT asimétricos (RS256/EdDSA + endpoint JWKS) con claims mínimos necesarios para evitar acoplar las bases de datos de los demás microservicios a user_db.
Corregir hallazgos prioritarios de seguridad y configuración en ms-users:
Eliminar el uso de la cedula como contraseña inicial en UsersService.create (usar contraseña aleatoria/temporal, enlace de activación o flujo de cambio obligatorio en el primer inicio de sesión, y añadir un endpoint autenticado para cambio de contraseña propia).
Desactivar synchronize: true en TypeORM y adoptar migraciones versionadas.
Corregir la integración de envSchema (Zod) en ConfigModule.forRoot usando la opción validate para garantizar que la validación de variables realmente se ejecute al iniciar.
Establecer ENV NODE_ENV=production en la imagen final del Dockerfile para evitar exponer /docs (Swagger) y errores de validación en producción, y añadir HEALTHCHECK.
Actualizar info/endpoints.md, info/guia-endpoints.md y los archivos de pruebas (app.controller.spec.ts, test/app.e2e-spec.ts) para que reflejen las rutas y DTOs reales (/api/v1/health, CreateUserDto, módulos y menús).