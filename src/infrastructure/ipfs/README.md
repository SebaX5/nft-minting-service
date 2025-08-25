# IPFS Infrastructure

Esta carpeta contiene las implementaciones de los adapters IPFS para el servicio de minting de NFTs.

## Proveedores Soportados

### Pinata
- **Cuándo usar**: Para aplicaciones que requieren pinning garantizado y alta disponibilidad
- **Ventajas**: Infraestructura robusta, pinning automático, dashboard de gestión
- **Configuración**: Requiere `PINATA_JWT` en variables de entorno

### Web3.Storage
- **Cuándo usar**: Para aplicaciones descentralizadas que priorizan la filosofía Web3
- **Ventajas**: Gratuito hasta ciertos límites, respaldado por Filecoin
- **Configuración**: Requiere `WEB3STORAGE_TOKEN` en variables de entorno

## Consideraciones de Rendimiento

### Tamaños de Archivo
- **Metadatos JSON**: Típicamente < 1KB, subida rápida en ambos proveedores
- **Imágenes**: Hasta varios MB, tiempo de subida variable según conexión
- **Límites**: Verificar límites específicos de cada proveedor

### Tiempos de Respuesta
- **Pinata**: ~1-3 segundos para archivos pequeños
- **Web3.Storage**: ~2-5 segundos para archivos pequeños
- **Propagación**: 30-60 segundos para disponibilidad global

### Pinning
- **Pinata**: Pinning automático incluido en el servicio
- **Web3.Storage**: Almacenamiento permanente respaldado por Filecoin

## Seguridad

### Gestión de Tokens
- Los tokens se leen exclusivamente desde variables de entorno
- **NUNCA** se loguean tokens o credenciales
- Se recomienda rotación periódica de tokens
- Usar diferentes tokens para desarrollo/producción

### Manejo de Errores
- Los errores no exponen información sensible
- Mensajes de error genéricos para fallos de autenticación
- Logging detallado solo en desarrollo

## Flujo de Uso

### Ejemplo Conceptual

1. **CreateMetadataUseCase** recibe datos del NFT
2. Llama a `ipfsClient.addJson(metadata)` 
3. Obtiene `metadataCid` del resultado
4. Almacena el CID en la base de datos
5. Retorna URI IPFS para el frontend

### Configuración Automática

El factory `createIpfsClient()` selecciona automáticamente el proveedor:
- Prioridad: Pinata > Web3.Storage
- Basado en tokens disponibles en el entorno
- Falla si no hay tokens configurados

## Estructura de Archivos

- `index.ts`: Factory y utilidades compartidas
- `PinataIpfsClient.ts`: Implementación para Pinata
- `Web3StorageClient.ts`: Implementación para Web3.Storage
- `README.md`: Esta documentación

## Dependencias

- `pinata-web3`: SDK oficial de Pinata v3
- `web3.storage`: Cliente oficial de Web3.Storage
- Ambos se instalan como dependencias opcionales según el proveedor usado