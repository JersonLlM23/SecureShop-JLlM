<#
.SYNOPSIS
  Verificacion integral de seguridad de SecureShop a traves del API Gateway.

.DESCRIPTION
  Ejecuta los casos de prueba del examen contra http://localhost:3000/api/v1.
  Requiere que la arquitectura este levantada con docker compose.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\verify-secureshop.ps1
#>

param(
    [string]$BaseUrl = 'http://localhost:3000/api/v1'
)

$ErrorActionPreference = 'Stop'

$script:Pass = 0
$script:Fail = 0

function Write-Result {
    param([string]$Name, [bool]$Condition, [string]$Detail)

    if ($Condition) {
        $script:Pass++
        Write-Host ("PASS  {0}" -f $Name) -ForegroundColor Green
    }
    else {
        $script:Fail++
        Write-Host ("FAIL  {0}  {1}" -f $Name, $Detail) -ForegroundColor Red
    }
}

function Invoke-Api {
    param(
        [string]$Method,
        [string]$Path,
        [string]$Token,
        $Body
    )

    $uri = "$BaseUrl$Path"
    $headers = @{}

    if ($Token) {
        $headers['Authorization'] = "Bearer $Token"
    }

    $params = @{
        Uri             = $uri
        Method          = $Method
        Headers         = $headers
        UseBasicParsing = $true
        TimeoutSec      = 20
    }

    if ($null -ne $Body) {
        $headers['Content-Type'] = 'application/json'
        $params['Body'] = if ($Body -is [string]) {
            $Body
        }
        else {
            $Body | ConvertTo-Json -Depth 10 -Compress
        }
    }

    try {
        $response = Invoke-WebRequest @params

        $json = $null
        try { $json = $response.Content | ConvertFrom-Json } catch { $json = $null }

        return [pscustomobject]@{
            Status  = [int]$response.StatusCode
            Body    = $response.Content
            Json    = $json
            Headers = $response.Headers
        }
    }
    catch {
        $response = $_.Exception.Response

        if ($null -eq $response) {
            throw
        }

        $status = [int]$response.StatusCode
        $stream = $response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        $content = $reader.ReadToEnd()
        $reader.Close()

        $json = $null
        try { $json = $content | ConvertFrom-Json } catch { $json = $null }

        return [pscustomobject]@{
            Status  = $status
            Body    = $content
            Json    = $json
            Headers = $response.Headers
        }
    }
}

function Get-Token {
    param([string]$Identifier, [string]$Password)

    $response = Invoke-Api -Method POST -Path '/auth/login' -Body @{
        identifier = $Identifier
        password   = $Password
    }

    if ($response.Status -eq 200 -and $response.Json.accessToken) {
        return $response.Json.accessToken
    }

    return $null
}

function Test-Case {
    param(
        [string]$Name,
        [object]$Response,
        [int]$Expected
    )

    Write-Result $Name ($Response.Status -eq $Expected) `
        ("esperado {0}, obtenido {1}: {2}" -f $Expected, $Response.Status, $Response.Body)
}

function Get-OrdersDbScalar {
    param([string]$Query)

    $output = & docker compose exec -T orders-postgres psql -U order_app -d order_db -tAc $Query 2>$null
    if ($LASTEXITCODE -ne 0) {
        return $null
    }

    return (($output | Out-String).Trim())
}

Write-Host '=============================================================='
Write-Host ' SecureShop - Verificacion integral de seguridad (API Gateway)'
Write-Host " Base: $BaseUrl"
Write-Host '=============================================================='

# ----------------------------------------------------------
# 0. Disponibilidad y controles perimetrales del Gateway
# ----------------------------------------------------------
Write-Host ''
Write-Host '[0] Gateway: health, cabeceras y rutas internas'

$health = Invoke-Api -Method GET -Path '/health'
Test-Case 'Health agregado responde 200' $health 200

$internal = Invoke-Api -Method GET -Path '/products/internal/00000000-0000-4000-8000-000000000000'
Test-Case 'Ruta interna bloqueada por el Gateway (403)' $internal 403

$unauth = Invoke-Api -Method GET -Path '/orders'
Test-Case 'Rechazo sin autenticacion GET /orders -> 401' $unauth 401

$security = Invoke-Api -Method GET -Path '/health'
$nosniff = $security.Headers['X-Content-Type-Options']
$nosniffValue = if ($nosniff -is [array]) { $nosniff[0] } else { $nosniff }
Write-Result 'Cabecera X-Content-Type-Options: nosniff' ($nosniffValue -eq 'nosniff') `
    ("obtenido: {0}" -f $nosniffValue)

$reqId = $security.Headers['X-Request-Id']
Write-Result 'Respuesta incluye X-Request-Id' ([bool]$reqId) ("obtenido: {0}" -f $reqId)

$poweredBy = $security.Headers['X-Powered-By']
Write-Result 'X-Powered-By oculto' ($null -eq $poweredBy) ("obtenido: {0}" -f $poweredBy)

# ----------------------------------------------------------
# 1. Login con admin, operador y nataly
# ----------------------------------------------------------
Write-Host ''
Write-Host '[1] Login de usuarios base'

$adminLogin = Invoke-Api -Method POST -Path '/auth/login' -Body @{ identifier = 'admin'; password = 'AdminSeguro2026!' }
Test-Case 'Login admin (200)' $adminLogin 200
$adminToken = $adminLogin.Json.accessToken

$operadorLogin = Invoke-Api -Method POST -Path '/auth/login' -Body @{ identifier = 'operador'; password = 'OperadorSeguro2026!' }
Test-Case 'Login operador (200)' $operadorLogin 200
$operadorToken = $operadorLogin.Json.accessToken

$clienteLogin = Invoke-Api -Method POST -Path '/auth/login' -Body @{ identifier = 'nataly'; password = 'ClienteSeguro2026!' }
Test-Case 'Login nataly CLIENTE (200)' $clienteLogin 200
$clienteToken = $clienteLogin.Json.accessToken

if (-not $adminToken -or -not $operadorToken -or -not $clienteToken) {
    Write-Host ''
    Write-Host 'No fue posible obtener tokens base. Abortando verificacion.' -ForegroundColor Red
    exit 1
}

$adminRoles = @($adminLogin.Json.user.roles)
$operadorRoles = @($operadorLogin.Json.user.roles)
$clienteRoles = @($clienteLogin.Json.user.roles)

Write-Result 'admin posee rol ADMIN' ($adminRoles -contains 'ADMIN') ("roles: {0}" -f ($adminRoles -join ','))
Write-Result 'operador posee rol OPERADOR' ($operadorRoles -contains 'OPERADOR') ("roles: {0}" -f ($operadorRoles -join ','))
Write-Result 'nataly posee rol CLIENTE' ($clienteRoles -contains 'CLIENTE') ("roles: {0}" -f ($clienteRoles -join ','))

# ----------------------------------------------------------
# Datos base: productos iniciales (sembrados)
# ----------------------------------------------------------
$products = Invoke-Api -Method GET -Path '/products?limit=10' -Token $clienteToken

if ($products.Status -ne 200 -or -not $products.Json.data -or $products.Json.data.Count -eq 0) {
    Write-Host ''
    Write-Host 'No hay productos iniciales disponibles. Verifique el seed de ms-products.' -ForegroundColor Red
    exit 1
}

$productId = $products.Json.data[0].id
$categoryId = $products.Json.data[0].category.id

$orderBody = @{
    items = @(
        @{ productId = $productId; cantidad = 1 }
    )
}

$productBody = @{
    nombre      = "Producto Gate $(Get-Date -Format 'yyyyMMddHHmmssfff')"
    descripcion = 'Producto de verificacion del API Gateway'
    precio      = 12.5
    stock       = 5
    categoryId  = $categoryId
}

# ----------------------------------------------------------
# Prueba repetible de rollback y estado final
# ----------------------------------------------------------
Write-Host ''
Write-Host '[rollback] fallo controlado con dos items y verificacion de estado'

$rollbackStockInitial = [string]$products.Json.data[0].stock
$rollbackOrdersInitial = Get-OrdersDbScalar 'SELECT count(*) FROM public.orders;'
$rollbackItemsInitial = Get-OrdersDbScalar 'SELECT count(*) FROM public.order_items;'

if ([string]::IsNullOrWhiteSpace($rollbackStockInitial) -or
    [string]::IsNullOrWhiteSpace($rollbackOrdersInitial) -or
    [string]::IsNullOrWhiteSpace($rollbackItemsInitial)) {
    Write-Result 'captura estado inicial rollback' $false `
        ("stock={0} orders={1} items={2}" -f $rollbackStockInitial, $rollbackOrdersInitial, $rollbackItemsInitial)
}
else {
    Write-Result 'captura estado inicial rollback' $true ''

    $rollbackBody = @{
        items = @(
            @{ productId = $productId; cantidad = 1 }
            @{ productId = '00000000-0000-4000-8000-000000000888'; cantidad = 1 }
        )
    }
    $rollbackResponse = Invoke-Api -Method POST -Path '/orders' -Token $clienteToken -Body $rollbackBody
    $controlledReject = @(400, 404, 409) -contains $rollbackResponse.Status
    Write-Result 'creacion parcial rechazada con error controlado' $controlledReject `
        ("esperado 400/404/409, obtenido {0}: {1}" -f $rollbackResponse.Status, $rollbackResponse.Body)

    $rollbackOrdersFinal = Get-OrdersDbScalar 'SELECT count(*) FROM public.orders;'
    $rollbackItemsFinal = Get-OrdersDbScalar 'SELECT count(*) FROM public.order_items;'

    Write-Result 'rollback mantiene conteo inicial de orders' `
        ($rollbackOrdersFinal -eq $rollbackOrdersInitial) `
        ("inicial={0} final={1}" -f $rollbackOrdersInitial, $rollbackOrdersFinal)
    Write-Result 'rollback mantiene conteo inicial de order_items' `
        ($rollbackItemsFinal -eq $rollbackItemsInitial) `
        ("inicial={0} final={1}" -f $rollbackItemsInitial, $rollbackItemsFinal)

    $rollbackProducts = Invoke-Api -Method GET -Path '/products?limit=10' -Token $clienteToken
    $rollbackStockFinal = if ($rollbackProducts.Status -eq 200 -and $rollbackProducts.Json.data) {
        [string]$rollbackProducts.Json.data[0].stock
    } else {
        $null
    }
    Write-Result 'rollback mantiene stock intacto' `
        ($rollbackStockFinal -eq $rollbackStockInitial) `
        ("inicial={0} final={1}" -f $rollbackStockInitial, $rollbackStockFinal)
}

# ----------------------------------------------------------
# 2. admin: no puede crear producto ni orden (403)
# ----------------------------------------------------------
Write-Host ''
Write-Host '[2] admin: privilegios indebidos (403)'

$adminCreateProduct = Invoke-Api -Method POST -Path '/products' -Token $adminToken -Body $productBody
Test-Case 'admin POST /products -> 403' $adminCreateProduct 403

$adminCreateOrder = Invoke-Api -Method POST -Path '/orders' -Token $adminToken -Body $orderBody
Test-Case 'admin POST /orders -> 403' $adminCreateOrder 403

# ----------------------------------------------------------
# 3. operador: no puede crear usuario ni orden,
#    pero SI puede crear producto (201)
# ----------------------------------------------------------
Write-Host ''
Write-Host '[3] operador: separacion de funciones'

$operadorCreateUser = Invoke-Api -Method POST -Path '/users' -Token $operadorToken -Body @{
    cedula          = '1799999998'
    nombres         = 'Temp'
    apellidos       = 'Operador'
    fechaNacimiento = '1990-01-01'
    email           = 'temp.operador@secureshop.ec'
    telefono        = '0999999998'
}
Test-Case 'operador POST /users -> 403' $operadorCreateUser 403

$operadorCreateOrder = Invoke-Api -Method POST -Path '/orders' -Token $operadorToken -Body $orderBody
Test-Case 'operador POST /orders -> 403' $operadorCreateOrder 403

$operadorCreateProduct = Invoke-Api -Method POST -Path '/products' -Token $operadorToken -Body $productBody
Test-Case 'operador POST /products -> 201' $operadorCreateProduct 201

# ----------------------------------------------------------
# 4. nataly (CLIENTE): orden valida, inyeccion de campos
#    prohibidos y auto-aprobacion
# ----------------------------------------------------------
Write-Host ''
Write-Host '[4] nataly CLIENTE: creacion de orden y controles'

$clienteOrder = Invoke-Api -Method POST -Path '/orders' -Token $clienteToken -Body $orderBody
Test-Case 'nataly POST /orders valida -> 201' $clienteOrder 201
$orderId = $clienteOrder.Json.id

$injectedOrder = Invoke-Api -Method POST -Path '/orders' -Token $clienteToken -Body @{
    items  = @(
        @{ productId = $productId; cantidad = 1 }
    )
    precio = 0
    userId = '00000000-0000-4000-8000-000000000000'
}
Test-Case 'nataly POST /orders con precio/userId -> 400' $injectedOrder 400

if ($orderId) {
    $selfApprove = Invoke-Api -Method PATCH -Path "/orders/$orderId/status" -Token $clienteToken -Body @{ estado = 'APROBADA' }
    Test-Case 'nataly auto-aprobacion -> 403' $selfApprove 403
}
else {
    Write-Result 'nataly auto-aprobacion -> 403' $false 'no se obtuvo id de la orden'
}

# ----------------------------------------------------------
# 5. operador aprueba la orden y Separation of Duties
# ----------------------------------------------------------
Write-Host ''
Write-Host '[5] Aprobacion por operador y Separation of Duties'

if ($orderId) {
    $approve = Invoke-Api -Method PATCH -Path "/orders/$orderId/status" -Token $operadorToken -Body @{ estado = 'APROBADA' }
    Test-Case 'operador aprueba orden de nataly -> 200' $approve 200
}
else {
    Write-Result 'operador aprueba orden de nataly -> 200' $false 'no se obtuvo id de la orden'
}

$roles = Invoke-Api -Method GET -Path '/roles?limit=20' -Token $adminToken
$clienteRole = ($roles.Json.data | Where-Object { $_.rol -eq 'CLIENTE' } | Select-Object -First 1)
$operadorRole = ($roles.Json.data | Where-Object { $_.rol -eq 'OPERADOR' } | Select-Object -First 1)

Write-Result 'Roles CLIENTE y OPERADOR disponibles' ($null -ne $clienteRole -and $null -ne $operadorRole) `
    ("roles: {0}" -f (($roles.Json.data | ForEach-Object { $_.rol }) -join ','))

if ($null -ne $clienteRole -and $null -ne $operadorRole) {
    $dualCedula = '1799999999'

    $existing = Invoke-Api -Method GET -Path "/users/cedula/$dualCedula" -Token $adminToken

    if ($existing.Status -eq 200) {
        $dualUser = $existing.Json
        Write-Host ("INFO  Usuario dual existente: {0}" -f $dualUser.username) -ForegroundColor Yellow
    }
    else {
        $created = Invoke-Api -Method POST -Path '/users' -Token $adminToken -Body @{
            cedula          = $dualCedula
            nombres         = 'Dual'
            apellidos       = 'Role'
            fechaNacimiento = '1995-05-05'
            email           = 'dual.role@secureshop.ec'
            telefono        = '0999999999'
            roleId          = $clienteRole.id
        }
        Test-Case 'admin crea usuario CLIENTE dual -> 201' $created 201
        $dualUser = $created.Json
    }

    if ($dualUser -and $dualUser.id) {
        $addOperador = Invoke-Api -Method POST -Path '/user-roles' -Token $adminToken -Body @{
            userId = $dualUser.id
            roleId = $operadorRole.id
        }
        $operadorAssigned = @(201, 200, 409) -contains $addOperador.Status
        Write-Result 'usuario dual obtiene rol OPERADOR' $operadorAssigned `
            ("estado: {0} {1}" -f $addOperador.Status, $addOperador.Body)

        $addCliente = Invoke-Api -Method POST -Path '/user-roles' -Token $adminToken -Body @{
            userId = $dualUser.id
            roleId = $clienteRole.id
        }
        $clienteAssigned = @(201, 200, 409) -contains $addCliente.Status
        Write-Result 'usuario dual posee rol CLIENTE' $clienteAssigned `
            ("estado: {0} {1}" -f $addCliente.Status, $addCliente.Body)

        # La contrasena inicial de un usuario creado por API es su cedula.
        $dualToken = Get-Token -Identifier $dualUser.username -Password $dualCedula
        Write-Result 'login usuario dual (CLIENTE + OPERADOR)' ([bool]$dualToken) 'sin token'

        if ($dualToken) {
            $dualOrder = Invoke-Api -Method POST -Path '/orders' -Token $dualToken -Body $orderBody
            Test-Case 'usuario dual crea su propia orden -> 201' $dualOrder 201

            if ($dualOrder.Json.id) {
                $dualApprove = Invoke-Api -Method PATCH -Path ("/orders/{0}/status" -f $dualOrder.Json.id) -Token $dualToken -Body @{ estado = 'APROBADA' }
                Test-Case 'usuario dual auto-aprobacion -> 403 (SoD)' $dualApprove 403
            }
            else {
                Write-Result 'usuario dual auto-aprobacion -> 403 (SoD)' $false 'no se obtuvo id de la orden dual'
            }
        }
    }
    else {
        Write-Result 'usuario dual creado/disponible' $false 'sin id de usuario'
    }
}

# ----------------------------------------------------------
# Restricción directa BD mediante postgres_fdw
# ----------------------------------------------------------
Write-Host ''
Write-Host '[fdw] restriccion directa en order_db'

# El ERROR de PostgreSQL se escribe por stderr; con 'Stop' dispararia
# NativeCommandError y abortaria el script. Se captura como texto.
$previousErrorAction = $ErrorActionPreference
$ErrorActionPreference = 'Continue'

$fdwOutput = Get-Content -Raw database/test-fdw-security.sql | & docker compose exec -T orders-postgres psql -U order_app -d order_db -v VERBOSITY=verbose 2>&1
$fdwText = ($fdwOutput | Out-String)
Write-Result 'FDW rechaza usuario inexistente (23503)' ($fdwText -match '23503') 'no se encontró SQLSTATE 23503'

$productForStock = Get-OrdersDbScalar 'SELECT id::text FROM public.fdw_products WHERE estado = TRUE AND fecha_eliminacion IS NULL ORDER BY id LIMIT 1;'
if ($productForStock) {
    $stockOutput = & docker compose exec -T orders-postgres psql -U order_app -d order_db -v ON_ERROR_STOP=0 -v VERBOSITY=verbose -c "INSERT INTO public.order_items (order_id, product_id, cantidad, precio_unitario, subtotal) VALUES ('00000000-0000-4000-8000-000000000001', '$productForStock', 999999, 1.00, 999999.00);" 2>&1
    $stockText = ($stockOutput | Out-String)
    Write-Result 'FDW rechaza stock insuficiente (23514)' ($stockText -match '23514|Stock insuficiente') 'no se encontró SQLSTATE 23514'
}
else {
    Write-Result 'FDW rechaza stock insuficiente (23514)' $false 'no se encontró producto activo remoto'
}

$ErrorActionPreference = $previousErrorAction

# ----------------------------------------------------------
# Resumen
# ----------------------------------------------------------
Write-Host ''
Write-Host '=============================================================='
Write-Host (" RESULTADO: {0} PASS / {1} FAIL" -f $script:Pass, $script:Fail)
Write-Host '=============================================================='

if ($script:Fail -gt 0) {
    exit 1
}

exit 0
