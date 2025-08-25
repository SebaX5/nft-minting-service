# EIP-712 MintPermission: Especificación de Lazy Minting

## Objetivo

Especificar el esquema de permiso de mint basado en EIP-712 utilizado por el servicio para implementar lazy minting seguro, definiendo la estructura de datos, reglas de validación y ciclo de vida de los permisos de acuñación.

## Resumen

### Por Qué EIP-712

EIP-712 (Ethereum Typed Structured Data Hashing and Signing) proporciona:

- **Tipado Estructurado**: Definición clara de campos y tipos de datos
- **Protección contra Phishing**: Los wallets muestran datos legibles al usuario
- **Interoperabilidad**: Estándar soportado por todos los wallets principales
- **Seguridad Criptográfica**: Hash determinístico y verificable
- **Prevención de Replay**: Protección contra reutilización de firmas

### Beneficios del Lazy Minting

- **Eficiencia de Gas**: El usuario paga gas solo al mintear
- **Control de Acceso**: Validación server-side antes de permitir mint
- **Flexibilidad**: Permisos con condiciones y expiraciones
- **Escalabilidad**: Generación masiva de permisos sin costo blockchain

## Dominio EIP-712

### Configuración Conceptual

El dominio EIP-712 identifica únicamente el contexto de firma:

#### Campos del Dominio

| Campo | Valor | Origen |
|-------|-------|--------|
| `name` | "NFT Minting Service" | Configuración estática |
| `version` | "1.0" | Variable de entorno `EIP712_VERSION` |
| `chainId` | 1, 5, 137, etc. | Variable de entorno `CHAIN_ID` |
| `verifyingContract` | 0x742d35Cc... | Variable de entorno `CONTRACT_ADDRESS` |

#### Procedencia desde Configuración

```env
EIP712_DOMAIN_NAME="NFT Minting Service"
EIP712_VERSION="1.0"
CHAIN_ID=1
CONTRACT_ADDRESS=0x742d35Cc6634C0532925a3b8D4C9db96590b5c8e
```

### Importancia del Dominio

- **Separación de Contextos**: Firmas no reutilizables entre contratos
- **Identificación de Red**: Previene replay attacks cross-chain
- **Versionado**: Permite evolución del esquema sin romper compatibilidad

## Tipos y Campos del Mensaje

### Entidad MintPermission

#### Estructura Conceptual