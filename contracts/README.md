# Gestión de Direcciones de Contratos

## Objetivo

Este directorio contiene la configuración de direcciones de contratos inteligentes que alimenta el sistema EIP-712 del servicio de minting. El archivo `addresses.json` es la fuente de la verdad para el campo `verifyingContract` utilizado en `Eip712Policy.buildDomain(chainId, verifyingContract)` y debe mantenerse sincronizado con los despliegues reales de contratos.

## Estructura de addresses.json

El archivo está organizado como un objeto JSON con las siguientes características:

- **Claves principales**: Representan chainId como strings (ej: "1", "137", "11155111")
- **Campo `__meta`**: Contiene metadatos globales incluyendo domainName, domainVersion, updatedAt y maintainer
- **Campos por red**:
  - `verifyingContract`: Dirección EVM del contrato con prefijo 0x (42 caracteres)
  - `standard`: Tipo de token ("ERC721" o "ERC1155")
  - `collectionName`: Nombre descriptivo de la colección (opcional)
  - `notes`: Notas adicionales sobre el despliegue (opcional)

Ejemplo conceptual de entrada:
- chainId "11155111" (Sepolia) con verifyingContract, standard ERC721 y nombre de colección de prueba
- chainId "1" (Mainnet) con configuración de producción
- chainId "137" (Polygon) con soporte ERC1155
- chainId "8453" (Base) con configuración L2

## Cómo Actualizar

Para añadir una nueva red o actualizar un contrato existente:

1. **Verificar la dirección**: Confirmar que el contrato está desplegado y verificado en el explorador de bloques correspondiente
2. **Determinar el standard**: Identificar si es ERC721 o ERC1155 según la implementación
3. **Actualizar addresses.json**: Añadir o modificar la entrada correspondiente al chainId
4. **Actualizar metadatos**: Modificar el campo `updatedAt` con la fecha actual en formato ISO
5. **Documentar cambios**: Añadir notas descriptivas en el campo `notes`
6. **Abrir Pull Request**: Solicitar revisión antes de mergear a producción

## Buenas Prácticas

### Gestión de Contratos
- **Un contrato por red**: Mantener un solo `verifyingContract` por chainId para este servicio
- **Múltiples colecciones**: Si se requieren múltiples colecciones, documentar claramente cuál utiliza el backend
- **Consistencia**: Asegurar que todas las direcciones sigan el formato 0x + 40 caracteres hexadecimales

### Seguridad
- **Sin claves privadas**: NUNCA almacenar claves privadas o seeds en este archivo
- **Validación de entorno**: Verificar que `CHAIN_ID` del archivo `.env` coincide con una clave existente en addresses.json
- **Acceso controlado**: Limitar permisos de escritura solo a administradores autorizados

### Compatibilidad
- **ERC-721 vs ERC-1155**: El campo `standard` afecta la validación de `qty` en permisos de mint
  - ERC721: qty debe ser exactamente 1
  - ERC1155: qty puede ser mayor a 1
- **Retrocompatibilidad**: Mantener entradas existentes al añadir nuevas redes

## Checklist Antes de Producción

Antes de desplegar cambios a producción, verificar:

- [ ] **Dirección verificada**: El contrato está verificado en el explorador de bloques
- [ ] **CHAIN_ID correcto**: La variable de entorno coincide con una entrada en addresses.json
- [ ] **Firma funcional**: El verifyingContract ha sido probado con scripts de verificación de firma
- [ ] **Marketplaces informados**: Si aplica, notificar a OpenSea, Blur u otros marketplaces sobre la nueva colección
- [ ] **Documentación actualizada**: Todos los campos obligatorios están completos
- [ ] **Backup realizado**: Respaldar la configuración anterior antes de aplicar cambios

## Troubleshooting

### Errores Comunes
- **Invalid verifying contract**: Verificar que la dirección tenga exactamente 42 caracteres y prefijo 0x
- **Chain ID mismatch**: Confirmar que CHAIN_ID en .env existe como clave en addresses.json
- **Signature verification failed**: Validar que el contrato implementa EIP-712 correctamente

### Logs Relevantes
Buscar en logs del servicio mensajes relacionados con:
- `Eip712Policy.buildDomain`
- `SignatureService.sign`
- `Chain ID validation`