import { bootstrap, shutdown } from './bootstrap';
import { logger } from './config/logger';
import { VERSION, COMMIT_SHA } from './version';
import type { Server } from 'http';

const SERVICE_NAME = '[nft-mint]';

async function main(): Promise<void> {
  let server: Server | undefined;

  try {
    // Log inicial con información del entorno
    const nodeEnv = process.env.NODE_ENV || 'development';
    const chainId = process.env.CHAIN_ID;
    const verifyingContract = process.env.VERIFYING_CONTRACT;
    
    logger.info(`${SERVICE_NAME} Starting service`, {
      version: VERSION,
      commit: COMMIT_SHA,
      nodeEnv,
      chainId: chainId || 'not-set',
      verifyingContract: verifyingContract || 'not-set'
    });

    // Bootstrap del servicio
    const result = await bootstrap();
    server = result.server;

    const port = process.env.PORT || '3000';
    logger.info(`${SERVICE_NAME} Server started successfully on port ${port}`);

  } catch (error) {
    logger.error(`${SERVICE_NAME} Failed to start server`, { error });
    process.exit(1);
  }

  // Manejadores para apagado ordenado
  const gracefulShutdown = async (signal: string): Promise<void> => {
    logger.info(`${SERVICE_NAME} Received ${signal}, shutting down gracefully`);
    
    if (server) {
      try {
        await shutdown(server);
        logger.info(`${SERVICE_NAME} Shutdown completed successfully`);
        process.exit(0);
      } catch (error) {
        logger.error(`${SERVICE_NAME} Error during shutdown`, { error });
        process.exit(1);
      }
    } else {
      process.exit(0);
    }
  };

  // Manejadores de señales del sistema
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  // Manejadores de errores no capturados
  process.on('unhandledRejection', (reason, promise) => {
    logger.error(`${SERVICE_NAME} Unhandled Rejection at:`, { promise, reason });
    gracefulShutdown('unhandledRejection');
  });

  process.on('uncaughtException', (error) => {
    logger.error(`${SERVICE_NAME} Uncaught Exception:`, { error });
    gracefulShutdown('uncaughtException');
  });
}

// Ejecutar la aplicación
main().catch((error) => {
  console.error('Fatal error during startup:', error);
  process.exit(1);
});