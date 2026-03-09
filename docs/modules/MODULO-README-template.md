# [Nombre del modulo]

## 1. Objetivo
Que resuelve este modulo y por que existe.

## 2. Alcance
Incluye:
- 

No incluye:
- 

## 3. Modelo de dominio
Entidades principales:
- Entidad A
- Entidad B

Reglas de negocio clave:
- Regla 1
- Regla 2

## 4. Estructura de carpetas sugerida
```text
src/[modulo]/
  domain/
  application/
  infrastructure/
  interfaces/
```

## 5. Contratos (API/eventos)
### Endpoints
- `GET /api/...`
- `POST /api/...`

### DTO de entrada
```ts
// Ejemplo
export interface CrearXRequest {
  nombre: string;
}
```

### DTO de salida
```ts
// Ejemplo
export interface CrearXResponse {
  id: string;
}
```

## 6. Dependencias
Dependencias internas:
- 

Dependencias externas:
- 

## 7. Errores de dominio
- `ERROR_X`
- `ERROR_Y`

## 8. Observabilidad
- Logs relevantes:
- Metricas/contadores:
- Campos de trazabilidad (`correlationId`):

## 9. Testing
Pruebas unitarias:
- 

Pruebas de integracion:
- 

Fixtures:
- 

## 10. Runbook de mantenimiento
Tareas comunes:
1. 
2. 
3. 

## 11. Cambios recientes
- YYYY-MM-DD: 
