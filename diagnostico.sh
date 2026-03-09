#!/bin/bash

# 🩺 SCRIPT DE DIAGNÓSTICO DALCA-METRIX
# Fecha: 27 de Febrero, 2026
# Propósito: Identificar problemas de conexión

echo "🔍 INICIANDO DIAGNÓSTICO DALCA-METRIX..."
echo "=================================="

# 1. Verificar Node.js
echo "📋 Verificando Node.js..."
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version)
    echo "✅ Node.js instalado: $NODE_VERSION"
else
    echo "❌ Node.js NO instalado"
    echo "💡 Solución: Instalar Node.js 20+"
    exit 1
fi

# 2. Verificar npm
echo "📋 Verificando npm..."
if command -v npm &> /dev/null; then
    NPM_VERSION=$(npm --version)
    echo "✅ npm instalado: $NPM_VERSION"
else
    echo "❌ npm NO instalado"
    exit 1
fi

# 3. Verificar si estamos en el directorio correcto
echo "📋 Verificando directorio..."
if [ -f "package.json" ]; then
    echo "✅ Directorio correcto (package.json encontrado)"
    PWD=$(pwd)
    echo "📍 Ubicación: $PWD"
else
    echo "❌ NO estamos en el directorio del proyecto"
    echo "💡 Solución: cd /ruta/a/dalcametrix"
    exit 1
fi

# 4. Verificar dependencias instaladas
echo "📋 Verificando dependencias..."
if [ -d "node_modules" ]; then
    echo "✅ Dependencias instaladas"
else
    echo "❌ Dependencias NO instaladas"
    echo "💡 Solución: npm install"
    exit 1
fi

# 5. Verificar base de datos
echo "📋 Verificando base de datos..."
if [ -f "dev.db" ]; then
    echo "✅ Base de datos encontrada"
    DB_SIZE=$(du -h dev.db | cut -f1)
    echo "💾 Tamaño: $DB_SIZE"
else
    echo "⚠️  Base de datos NO encontrada (se creará automáticamente)"
fi

# 6. Verificar si el backend está corriendo
echo "📋 Verificando backend..."
if lsof -i :3001 &> /dev/null; then
    echo "✅ Backend corriendo en puerto 3001"
    BACKEND_PID=$(lsof -ti:3001)
    echo "🔧 PID: $BACKEND_PID"
else
    echo "❌ Backend NO corriendo en puerto 3001"
    echo "💡 Solución: npm run dev:server"
fi

# 7. Verificar si el frontend está corriendo
echo "📋 Verificando frontend..."
if lsof -i :3000 &> /dev/null; then
    echo "✅ Frontend corriendo en puerto 3000"
    FRONTEND_PID=$(lsof -ti:3000)
    echo "🔧 PID: $FRONTEND_PID"
else
    echo "❌ Frontend NO corriendo en puerto 3000"
    echo "💡 Solución: npm run dev"
fi

# 8. Probar conexión al backend
echo "📋 Probando conexión al backend..."
if curl -s --max-time 5 http://127.0.0.1:3001/api/projects &> /dev/null; then
    echo "✅ Backend responde correctamente"
else
    echo "❌ Backend NO responde"
    echo "💡 Posibles causas:"
    echo "   - Backend no iniciado"
    echo "   - Puerto incorrecto"
    echo "   - Firewall bloqueando"
fi

# 9. Verificar variables de entorno
echo "📋 Verificando configuración..."
if [ -f ".env" ]; then
    echo "✅ Archivo .env encontrado"
    echo "📝 Contenido:"
    cat .env | grep -v "PASSWORD\|SECRET\|KEY" | sed 's/^/   /'
else
    echo "⚠️  Archivo .env NO encontrado"
    echo "💡 Se usará configuración por defecto"
fi

# 10. Verificar espacio en disco
echo "📋 Verificando espacio en disco..."
DISK_USAGE=$(df . | tail -1 | awk '{print $5}' | sed 's/%//')
DISK_AVAILABLE=$(df -h . | tail -1 | awk '{print $4}')
echo "💾 Espacio usado: $DISK_USAGE%"
echo "💾 Espacio disponible: $DISK_AVAILABLE"

if [ "$DISK_USAGE" -gt 90 ]; then
    echo "⚠️  Espacio en disco CRÍTICO"
else
    echo "✅ Espacio en disco OK"
fi

echo ""
echo "🎯 RESUMEN DEL DIAGNÓSTICO"
echo "=================================="

# Resumen final
if command -v node &> /dev/null && [ -f "package.json" ] && [ -d "node_modules" ]; then
    echo "🚀 DALCA-Metrix está listo para iniciar"
    echo ""
    echo "💡 Comandos útiles:"
    echo "   npm run dev          - Iniciar aplicación completa"
    echo "   npm run dev:server   - Iniciar solo backend"
    echo "   npm run dev:client   - Iniciar solo frontend"
    echo "   npm run build        - Construir para producción"
else
    echo "❌ Hay problemas que resolver antes de iniciar"
fi

echo ""
echo "📊 Para más ayuda, revisa DOCUMENTACION_TECNICA.md"
echo "🔍 Fin del diagnóstico"
