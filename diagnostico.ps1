# 🩺 SCRIPT DE DIAGNÓSTICO DALCA-METRIX - WINDOWS
# Fecha: 27 de Febrero, 2026
# Propósito: Identificar problemas de conexión en Windows 11

Write-Host "🔍 INICIANDO DIAGNÓSTICO DALCA-METRIX..." -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan

# 1. Verificar Node.js
Write-Host "📋 Verificando Node.js..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "✅ Node.js instalado: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js NO instalado" -ForegroundColor Red
    Write-Host "💡 Solución: Descargar e instalar Node.js 20+ desde https://nodejs.org" -ForegroundColor Yellow
    exit 1
}

# 2. Verificar npm
Write-Host "📋 Verificando npm..." -ForegroundColor Yellow
try {
    $npmVersion = npm --version
    Write-Host "✅ npm instalado: $npmVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ npm NO instalado" -ForegroundColor Red
    exit 1
}

# 3. Verificar si estamos en el directorio correcto
Write-Host "📋 Verificando directorio..." -ForegroundColor Yellow
if (Test-Path "package.json") {
    Write-Host "✅ Directorio correcto (package.json encontrado)" -ForegroundColor Green
    $currentDir = Get-Location
    Write-Host "📍 Ubicación: $currentDir" -ForegroundColor Green
} else {
    Write-Host "❌ NO estamos en el directorio del proyecto" -ForegroundColor Red
    Write-Host "💡 Solución: cd C:\ruta\a\dalcametrix" -ForegroundColor Yellow
    exit 1
}

# 4. Verificar dependencias instaladas
Write-Host "📋 Verificando dependencias..." -ForegroundColor Yellow
if (Test-Path "node_modules") {
    Write-Host "✅ Dependencias instaladas" -ForegroundColor Green
} else {
    Write-Host "❌ Dependencias NO instaladas" -ForegroundColor Red
    Write-Host "💡 Solución: npm install" -ForegroundColor Yellow
    exit 1
}

# 5. Verificar base de datos
Write-Host "📋 Verificando base de datos..." -ForegroundColor Yellow
if (Test-Path "dev.db") {
    Write-Host "✅ Base de datos encontrada" -ForegroundColor Green
    $dbSize = (Get-Item dev.db).Length / 1KB
    Write-Host "💾 Tamaño: $dbSize KB" -ForegroundColor Green
} else {
    Write-Host "⚠️  Base de datos NO encontrada (se creará automáticamente)" -ForegroundColor Yellow
}

# 6. Verificar si el backend está corriendo
Write-Host "📋 Verificando backend..." -ForegroundColor Yellow
$backendProcess = Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue
if ($backendProcess) {
    Write-Host "✅ Backend corriendo en puerto 3001" -ForegroundColor Green
    $backendPid = $backendProcess.OwningProcess
    Write-Host "🔧 PID: $backendPid" -ForegroundColor Green
} else {
    Write-Host "❌ Backend NO corriendo en puerto 3001" -ForegroundColor Red
    Write-Host "💡 Solución: npm run dev:server" -ForegroundColor Yellow
}

# 7. Verificar si el frontend está corriendo
Write-Host "📋 Verificando frontend..." -ForegroundColor Yellow
$frontendProcess = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue
if ($frontendProcess) {
    Write-Host "✅ Frontend corriendo en puerto 3000" -ForegroundColor Green
    $frontendPid = $frontendProcess.OwningProcess
    Write-Host "🔧 PID: $frontendPid" -ForegroundColor Green
} else {
    Write-Host "❌ Frontend NO corriendo en puerto 3000" -ForegroundColor Red
    Write-Host "💡 Solución: npm run dev" -ForegroundColor Yellow
}

# 8. Probar conexión al backend
Write-Host "📋 Probando conexión al backend..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:3001/api/projects" -TimeoutSec 5 -UseBasicParsing -ErrorAction Stop
    if ($response.StatusCode -eq 200) {
        Write-Host "✅ Backend responde correctamente" -ForegroundColor Green
    } else {
        Write-Host "❌ Backend responde con error: $($response.StatusCode)" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ Backend NO responde" -ForegroundColor Red
    Write-Host "💡 Posibles causas:" -ForegroundColor Yellow
    Write-Host "   - Backend no iniciado" -ForegroundColor Yellow
    Write-Host "   - Puerto incorrecto" -ForegroundColor Yellow
    Write-Host "   - Firewall bloqueando" -ForegroundColor Yellow
}

# 9. Verificar variables de entorno
Write-Host "📋 Verificando configuración..." -ForegroundColor Yellow
if (Test-Path ".env") {
    Write-Host "✅ Archivo .env encontrado" -ForegroundColor Green
    Write-Host "📝 Contenido:" -ForegroundColor Green
    Get-Content .env | Where-Object { $_ -notmatch "PASSWORD|SECRET|KEY" } | ForEach-Object { "   $_" }
} else {
    Write-Host "⚠️  Archivo .env NO encontrado" -ForegroundColor Yellow
    Write-Host "💡 Se usará configuración por defecto" -ForegroundColor Yellow
}

# 10. Verificar espacio en disco
Write-Host "📋 Verificando espacio en disco..." -ForegroundColor Yellow
$disk = Get-WmiObject -Class Win32_LogicalDisk | Where-Object { $_.DeviceID -eq "C:" }
$diskFree = [math]::Round($disk.FreeSpace / 1GB, 2)
$diskTotal = [math]::Round($disk.Size / 1GB, 2)
$diskUsed = [math]::Round((($disk.Size - $disk.FreeSpace) / $disk.Size) * 100, 1)

Write-Host "💾 Espacio usado: $diskUsed%" -ForegroundColor Green
Write-Host "💾 Espacio disponible: $diskFree GB" -ForegroundColor Green

if ($diskUsed -gt 90) {
    Write-Host "⚠️  Espacio en disco CRÍTICO" -ForegroundColor Red
} else {
    Write-Host "✅ Espacio en disco OK" -ForegroundColor Green
}

Write-Host ""
Write-Host "🎯 RESUMEN DEL DIAGNÓSTICO" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan

# Resumen final
if ((Get-Command node -ErrorAction SilentlyContinue) -and (Test-Path "package.json") -and (Test-Path "node_modules")) {
    Write-Host "🚀 DALCA-Metrix está listo para iniciar" -ForegroundColor Green
    Write-Host ""
    Write-Host "💡 Comandos útiles:" -ForegroundColor Yellow
    Write-Host "   npm run dev          - Iniciar aplicación completa" -ForegroundColor White
    Write-Host "   npm run dev:server   - Iniciar solo backend" -ForegroundColor White
    Write-Host "   npm run dev:client   - Iniciar solo frontend" -ForegroundColor White
    Write-Host "   npm run build        - Construir para producción" -ForegroundColor White
} else {
    Write-Host "❌ Hay problemas que resolver antes de iniciar" -ForegroundColor Red
}

Write-Host ""
Write-Host "📊 Para más ayuda, revisa DOCUMENTACION_TECNICA.md" -ForegroundColor Cyan
Write-Host "🔍 Fin del diagnóstico" -ForegroundColor Cyan

# Mantener ventana abierta
Read-Host "Presione Enter para salir..."
