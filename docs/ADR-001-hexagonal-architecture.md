# ADR-001: Arquitectura Hexagonal para Servicio de Minting NFT

## Objetivo

Registrar la decisión de adoptar Arquitectura Hexagonal (Ports & Adapters) para el desarrollo del Servicio de Minting NFT + Metadata/IPFS, estableciendo las bases arquitectónicas que permitan desacoplar el dominio de negocio de los frameworks y proveedores externos.

## Contexto del Problema

El servicio de minting NFT presenta varios desafíos arquitectónicos críticos:

### Necesidades de Desacoplamiento
- **Frameworks**: Independencia de Express, Mongoose y librerías específicas
- **Proveedores IPFS**: Capacidad de alternar entre Pinata ↔ Web3.Storage sin impacto en lógica de negocio
- **Librerías Blockchain**: Flexibilidad para cambiar entre ethers ↔ viem según necesidades del proyecto
- **Base de Datos**: Posibilidad de migrar de MongoDB a otras soluciones sin refactoring masivo

### Requisitos de Testabilidad
- Pruebas unitarias del dominio sin dependencias externas
- Mocking sencillo de adaptadores de infraestructura
- Validación de reglas de negocio de forma aislada
- Testing de integración por capas

### Escalabilidad de Equipos
- Desarrollo paralelo en diferentes capas
- Onboarding simplificado para nuevos desarrolladores
- Separación clara de responsabilidades

## Decisión

### Arquitectura de Capas

#### 1. Domain (Núcleo)
- **Entidades**: Asset, MintRequest, Nonce, AllowlistEntry
- **Value Objects**: WalletAddress, TokenId, Metadata, Signature
- **Domain Services**: MintingPolicy, AllowlistValidator, NonceManager
- **Reglas de Negocio**: Validaciones EIP-712, políticas de expiración, límites de cantidad

#### 2. Application/UseCases (Orquestación)
- **Use Cases**: PrepareMintUseCase, ExecuteAirdropUseCase, ValidateAllowlistUseCase
- **DTOs**: MintRequestDTO, AssetMetadataDTO, AllowlistProofDTO
- **Interfaces de Ports**: Definición de contratos hacia infraestructura

#### 3. Ports (Contratos)
- **Inbound**: Controladores REST, handlers de eventos
- **Outbound**: Repositorios, servicios externos, colas

#### 4. Adapters (Implementaciones)
- **Inbound**: ExpressAdapter, GraphQLAdapter
- **Outbound**: MongoAdapter, PinataAdapter, EthersAdapter

### Flujo de Dependencias