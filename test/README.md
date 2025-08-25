# Guía de Tests

Este directorio contiene la configuración y utilidades para ejecutar tests en el proyecto NFT Minting Service.

## Ejecución de Tests

El proyecto puede ejecutarse de dos maneras principales:

### Opción 1: Node Test Runner (con compilación)

Primero compila el proyecto a JavaScript y luego ejecuta los tests con el runner nativo de Node:

```bash
npm run build
node --test dist/test/**/*.js
```

### Opción 2: Ejecución directa de TypeScript

Si el proyecto usa tsx, puedes ejecutar los archivos .ts directamente:

```bash
npx tsx --test test/**/*.ts
```

O con ts-node:

```bash
npx ts-node --test test/**/*.ts
```

## Configuración de Entorno

**Importante**: Todos los tests deben importar `applyTestEnv` de `test/setup` al comienzo para configurar las variables de entorno necesarias:

```typescript
import { applyTestEnv } from './setup';

// Al inicio de cada archivo de test
applyTestEnv();
```

Esto asegura que `src/config/env.ts` pueda validar correctamente en modo test.

## Estructura Recomendada

### Tests Unitarios (`test/unit/`)

- Tests de dominio y aplicación sin I/O
- No deben tocar red, disco, ni bases de datos reales
- Usan mocks y stubs para dependencias externas
- Ejecución rápida y determinística

### Tests E2E (`test/e2e/`)

- Tests de integración completos
- Pueden usar MongoDB y servicios IPFS falsos o de desarrollo
- Simulan flujos completos de usuario
- Más lentos pero verifican la integración real

## Buenas Prácticas

### Seguridad

- **Nunca uses claves reales en tests**
- Utiliza únicamente los valores dummy definidos en `test/setup.ts`
- Las claves privadas de test son obviamente inseguras y solo para desarrollo

### Organización

- Agrupa tests relacionados en el mismo archivo
- Usa nombres descriptivos para tests y suites
- Mantén los tests independientes entre sí
- Limpia recursos después de cada test si es necesario

### Performance

- Los tests unitarios deben ejecutarse en milisegundos
- Los tests E2E pueden tomar más tiempo pero deben ser razonables
- Usa `beforeEach`/`afterEach` para setup/cleanup común

## Utilidades Disponibles

El archivo `test/test-helpers.ts` proporciona utilidades comunes:

- Generadores de datos aleatorios (`randomHex`, `dummyWallet`)
- Helpers de tiempo (`futureTimestampSec`, `pastTimestampSec`)
- Verificadores de Result (`assertOk`, `assertErr`)
- Factories para entidades de dominio (`makeAssetProps`, `makeMintRequestProps`)
- Utilidades Merkle (`fakeMerkleProof`)

Estas utilidades están diseñadas para ser puras y no realizar I/O.