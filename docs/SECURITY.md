# Políticas y Prácticas de Seguridad

## Objetivo

Establecer las políticas y prácticas de seguridad operativa y de desarrollo para el Servicio de Minting NFT, garantizando la protección de activos digitales, claves privadas y datos de usuarios mediante controles técnicos y procedimentales.

## Gestión de Secretos

### Almacenamiento de Variables Sensibles

#### Entornos de Desarrollo
- Variables en archivos `.env` locales (NUNCA commitear)
- Uso de `.env.example` como template sin valores reales
- Rotación semanal de claves de desarrollo

#### Entornos de Producción
- **Preferido**: AWS Secrets Manager, Azure Key Vault, o HashiCorp Vault
- **Alternativo**: Variables de entorno del sistema operativo
- **Prohibido**: Archivos de configuración, bases de datos, logs

### Rotación de SIGNER_PRIVATE_KEY

#### Frecuencia
- **Producción**: Cada 90 días o ante incidente
- **Staging**: Cada 30 días
- **Desarrollo**: Cada 7 días

#### Procedimiento
1. Generar nueva clave con entropía suficiente
2. Actualizar configuración en vault/KMS
3. Desplegar nueva versión con graceful restart
4. Verificar firmas con nueva clave
5. Revocar acceso a clave anterior
6. Documentar cambio en log de auditoría

### Políticas de Acceso Mínimo

| Rol | Acceso a Secretos | Justificación |
|-----|------------------|---------------|
| Developer | Solo desarrollo | Testing local |
| DevOps | Staging + Prod | Despliegues |
| Security | Todos | Auditoría |
| Support | Ninguno | Principio de menor privilegio |

## Firmas Criptográficas

### Estándar EIP-712 Obligatorio

#### Implementación Requerida
- **Único método permitido**: EIP-712 structured data signing
- **Prohibido terminantemente**: `eth_sign`, `personal_sign`
- **Validación**: Verificar `_TypedDataEncoder` en todas las firmas

#### Validación de Expiraciones
- **Margen mínimo**: 5 minutos desde creación
- **Máximo permitido**: 24 horas
- **Clock drift tolerance**: ±30 segundos
- **Validación server-side**: Obligatoria antes de procesamiento

### Nonces de Un Solo Uso

#### Generación
- **Entropía**: Mínimo 256 bits
- **Formato**: bytes32 con timestamp + random
- **Unicidad**: Por wallet + propósito

#### Gestión
- **TTL**: Igual a expiración del permiso
- **Storage**: Redis con expiración automática
- **Validación**: Atómica (check + mark used)

## Rate Limiting y Anti-Abuso

### Límites por IP

| Endpoint | Límite | Ventana | Acción |
|----------|--------|---------|--------|
| `/nft/mint/prepare` | 10 req | 1 min | Block 5 min |
| `/nft/mint/execute` | 5 req | 1 min | Block 10 min |
| `/admin/*` | 100 req | 1 hora | Block 1 hora |

### Límites por Wallet

| Operación | Límite | Ventana | Escalado |
|-----------|--------|---------|----------|
| Mint requests | 3 | 1 hora | +2 horas por exceso |
| Allowlist checks | 20 | 1 min | +5 min por exceso |
| Metadata uploads | 10 | 1 día | +1 día por exceso |

### Respuesta Estandarizada

```json
{
  "error": "RATE_LIMIT_EXCEEDED",
  "message": "Too many requests",
  "retryAfter": 300,
  "limit": 10,
  "remaining": 0,
  "resetTime": "2024-01-15T10:30:00Z"
}
```

### Bloqueo Temporal Escalonado

1. **Primera violación**: 5 minutos
2. **Segunda violación (24h)**: 15 minutos
3. **Tercera violación (24h)**: 1 hora
4. **Cuarta+ violación (24h)**: 24 horas

## Idempotencia

### Uso de Idempotency-Key

#### Operaciones Requeridas
- `/admin/airdrop`
- `/nft/mint/prepare`
- `/admin/allowlist/update`

#### Formato de Clave
- **Longitud**: 16-64 caracteres
- **Caracteres permitidos**: `[a-zA-Z0-9-_]`
- **Generación recomendada**: UUID v4

#### TTL Recomendado

| Operación | TTL | Justificación |
|-----------|-----|---------------|
| Mint prepare | 1 hora | Tiempo de ejecución típico |
| Airdrop | 24 horas | Procesamiento batch |
| Allowlist update | 1 hora | Cambios frecuentes |

### Almacenamiento del Resultado

- **Storage**: Redis con TTL automático
- **Estructura**: `idempotency:{key}` → `{status, result, timestamp}`
- **Respuesta**: Misma estructura que operación original

## Validación de Entrada

### Esquemas de Request

#### Librería Recomendada
- **Preferida**: Zod para TypeScript
- **Alternativa**: Celebrate (Joi wrapper)
- **Validación**: En middleware antes de controladores

#### Campos Críticos

| Campo | Validación | Ejemplo |
|-------|------------|----------|
| `walletAddress` | Checksum válido | `0x742d35Cc6634C0532925a3b8D4C9db96590b5c8e` |
| `quantity` | 1-100, entero | `5` |
| `nonce` | bytes32 hex | `0x1234...` |
| `signature` | 132 chars hex | `0x1b2c3d...` |

### Listas Allowlist y Pruebas Merkle

#### Validación de Proof
- **Algoritmo**: Keccak256 hash pairs
- **Verificación**: Server-side obligatoria
- **Timeout**: Máximo 5 segundos por verificación

#### Formato de Allowlist
```json
{
  "merkleRoot": "0xabc123...",
  "entries": [
    {
      "address": "0x742d35...",
      "maxQuantity": 3,
      "proof": ["0xdef456...", "0x789abc..."]
    }
  ]
}
```

### Sanitización de Metadatos

#### Longitudes Máximas

| Campo | Límite | Sanitización |
|-------|--------|-------------|
| `name` | 100 chars | Trim + escape HTML |
| `description` | 1000 chars | Trim + escape HTML |
| `image` | URL válida | Validar CID IPFS |
| `attributes` | 20 items | Validar estructura |

#### Formatos CID
- **Versión**: CIDv1 preferida
- **Codec**: `dag-pb` para imágenes
- **Hash**: SHA-256
- **Validación**: Regex + librería CID

## Logs y Trazabilidad

### Qué Se Loguea

#### Eventos de Seguridad
- Intentos de autenticación fallidos
- Rate limiting activado
- Firmas inválidas
- Accesos a endpoints admin

#### Operaciones de Negocio
- Mint requests preparados
- Airdrops ejecutados
- Allowlist updates
- IPFS uploads

### Qué NO Se Loguea

#### Datos Sensibles Prohibidos
- Claves privadas o seeds
- Tokens de API completos
- Datos personales identificables
- Contenido completo de metadatos

### Niveles de Log

| Nivel | Uso | Ejemplos |
|-------|-----|----------|
| ERROR | Fallos críticos | Firma inválida, DB down |
| WARN | Situaciones anómalas | Rate limit cerca, clock drift |
| INFO | Operaciones normales | Mint preparado, airdrop iniciado |
| DEBUG | Desarrollo | Validaciones internas |

### Correlación de Requests

- **Header**: `X-Request-ID` (UUID v4)
- **Propagación**: A todos los servicios downstream
- **Formato log**: `[REQUEST_ID] message`

## Permisos y Roles

### Rutas Públicas vs. Admin

#### Públicas (Sin Autenticación)
- `GET /health`
- `POST /nft/mint/prepare`
- `POST /nft/mint/execute`
- `GET /nft/metadata/:tokenId`

#### Admin (API Key/JWT)
- `POST /admin/airdrop`
- `PUT /admin/allowlist`
- `GET /admin/stats`
- `POST /admin/signature/revoke`

### Segregación de Tareas

| Rol | Permisos | Justificación |
|-----|----------|---------------|
| **Metadata Manager** | Upload IPFS, view stats | Gestión de contenido |
| **Mint Operator** | Prepare mints, view requests | Operaciones de minting |
| **Airdrop Admin** | Execute airdrops, manage allowlists | Distribución masiva |
| **Security Admin** | Revoke signatures, view logs | Respuesta a incidentes |

### Autenticación

#### API Keys
- **Formato**: `nft_live_` + 32 chars random
- **Almacenamiento**: Hash SHA-256 en DB
- **Rotación**: Cada 90 días
- **Scope**: Por rol específico

#### JWT (Alternativo)
- **Algoritmo**: RS256
- **Expiración**: 1 hora
- **Refresh**: 24 horas
- **Claims**: `role`, `permissions`, `exp`

## Dependencias y Actualizaciones

### Política de Actualización

#### Dependencias Críticas
- **Frecuencia**: Revisión semanal
- **Prioridad**: Parches de seguridad inmediatos
- **Testing**: Staging obligatorio antes de producción

#### Dependencias No Críticas
- **Frecuencia**: Revisión mensual
- **Criterio**: Beneficio vs. riesgo
- **Ventana**: Mantenimiento programado

### Escaneo SCA (Software Composition Analysis)

#### Herramientas
- **Preferida**: Snyk o GitHub Dependabot
- **Frecuencia**: Cada commit + nightly
- **Umbrales**: High/Critical → Block deployment

#### Proceso de Remediación
1. **Detección**: Alerta automática
2. **Evaluación**: Impacto en 24h
3. **Parche**: Aplicación en 72h
4. **Verificación**: Testing completo
5. **Despliegue**: Ventana de mantenimiento

### Bloqueo de Versiones Críticas

```json
{
  "overrides": {
    "vulnerable-package": ">=1.2.3"
  },
  "resolutions": {
    "**/lodash": "^4.17.21"
  }
}
```

## Backups y Recuperación

### Snapshots de MongoDB

#### Frecuencia
- **Producción**: Cada 6 horas
- **Staging**: Diario
- **Retención**: 30 días producción, 7 días staging

#### Contenido
- Colecciones de assets y mint requests
- Índices y configuraciones
- Usuarios y permisos
- **Excluido**: Logs y métricas temporales

### Restauración

#### RTO (Recovery Time Objective)
- **Crítico**: 4 horas
- **No crítico**: 24 horas

#### RPO (Recovery Point Objective)
- **Máximo**: 6 horas de datos perdidos
- **Objetivo**: 1 hora

### Pruebas Periódicas

#### Frecuencia
- **Restauración completa**: Trimestral
- **Restauración parcial**: Mensual
- **Validación de integridad**: Semanal

#### Checklist de Prueba
- [ ] Backup descargable
- [ ] Restauración exitosa
- [ ] Integridad de datos verificada
- [ ] Aplicación funcional post-restauración
- [ ] Tiempo de restauración documentado

## Incidentes

### Cómo Reportar

#### Canales
- **Crítico**: Slack #security-alerts + PagerDuty
- **Alto**: Email security@company.com
- **Medio/Bajo**: Ticket en sistema interno

#### Información Requerida
- Timestamp del incidente
- Descripción del problema
- Impacto estimado
- Pasos para reproducir
- Logs relevantes (sin datos sensibles)

### Clasificación de Severidad

| Nivel | Criterios | Ejemplos |
|-------|-----------|----------|
| **Crítico** | Compromiso de claves, pérdida de fondos | Private key leaked |
| **Alto** | Servicio inaccesible, vulnerabilidad explotable | API down, SQL injection |
| **Medio** | Degradación de performance, error funcional | Slow responses, validation bug |
| **Bajo** | Problemas menores, mejoras de seguridad | UI glitch, hardening |

### Tiempos Objetivo de Respuesta

| Severidad | Acknowledgment | Resolución |
|-----------|----------------|------------|
| Crítico | 15 minutos | 4 horas |
| Alto | 1 hora | 24 horas |
| Medio | 4 horas | 72 horas |
| Bajo | 24 horas | 2 semanas |

## Checklist Previo a Producción

### Variables de Entorno
- [ ] `SIGNER_PRIVATE_KEY` configurada en vault
- [ ] `MONGODB_URI` apunta a cluster de producción
- [ ] `PINATA_API_KEY` con permisos mínimos
- [ ] `RATE_LIMIT_*` configurados según especificación

### Dominios EIP-712
- [ ] `verifyingContract` apunta a contrato desplegado
- [ ] `chainId` coincide con red objetivo
- [ ] `name` y `version` actualizados

### Índices TTL
- [ ] Nonces con expiración automática
- [ ] Idempotency keys con TTL configurado
- [ ] Rate limiting buckets con cleanup

### Seguridad Web
- [ ] CORS configurado restrictivamente
- [ ] Helmet middleware activo
- [ ] HTTPS obligatorio (redirect HTTP)
- [ ] Security headers configurados

### Límites Configurados
- [ ] Request body size limitado (10MB)
- [ ] Rate limiting por IP y wallet activo
- [ ] Timeout de requests configurado (30s)
- [ ] Connection pooling optimizado

### Pruebas de Firma
- [ ] Firma EIP-712 validada end-to-end
- [ ] Nonce uniqueness verificado
- [ ] Expiración de permisos funcional
- [ ] Allowlist validation operativa

### Monitoreo
- [ ] Métricas de performance configuradas
- [ ] Alertas de error rate activas
- [ ] Logs centralizados y searchables
- [ ] Health checks respondiendo

### Backups
- [ ] Snapshots automáticos configurados
- [ ] Restauración probada en staging
- [ ] Retención de backups configurada
- [ ] Monitoreo de backup jobs activo

## Cumplimiento y Privacidad

### Tratamiento de Direcciones Públicas

#### Consideraciones Legales
- Las direcciones de wallet son públicas por naturaleza
- No constituyen datos personales bajo GDPR
- Pueden ser datos personales si se vinculan a identidad

#### Buenas Prácticas
- Almacenar solo direcciones necesarias para operación
- No vincular con datos personales sin consentimiento
- Permitir "olvido" de datos asociados no blockchain

### Almacenamiento Mínimo Necesario

#### Datos Retenidos
- Direcciones de wallet (operación)
- Metadatos de NFTs (funcionalidad)
- Logs de transacciones (auditoría)
- Nonces usados (seguridad)

#### Datos NO Retenidos
- IPs de usuarios (solo en logs temporales)
- User agents completos
- Datos de geolocalización
- Información de dispositivos

### Políticas de Retención

| Tipo de Dato | Retención | Justificación |
|--------------|-----------|---------------|
| Mint requests | 2 años | Auditoría y soporte |
| Logs de acceso | 90 días | Seguridad y debugging |
| Nonces usados | 24 horas | Prevención de replay |
| Métricas agregadas | 1 año | Analytics y optimización |

---

**Referencias Cruzadas**:
- Ver [ADR-001-hexagonal-architecture.md](./ADR-001-hexagonal-architecture.md) para arquitectura de adaptadores seguros
- Ver [EIP712-MintPermission.md](./EIP712-MintPermission.md) para implementación de firmas seguras