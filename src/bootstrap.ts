import type { Server } from 'http';
import { env } from './config/env';
import { logger } from './config/logger';
import { createServer } from './infrastructure/web/server';
import { connectMongo, disconnectMongo } from './infrastructure/db/mongoose';
import { AppError } from './errors/AppError';

const SERVICE_NAME = '[nft-mint]';

export interface BootstrapResult {
  server: Server;
}

export async function bootstrap(): Promise<BootstrapResult> {
  logger.info(`${SERVICE_NAME} Starting bootstrap process`);

  try {
    // Validar variables críticas
    await validateCriticalEnvironment();
    logger.info(`${SERVICE_NAME} Environment validation passed`);

    // Conectar a MongoDB
    await connectMongo();
    logger.info(`${SERVICE_NAME} MongoDB connection established`);

    // Crear y arrancar servidor HTTP
    const server = await createServer();
    const port = process.env.PORT || '3000';
    
    await new Promise<void>((resolve, reject) => {
      server.listen(parseInt(port, 10), (error?: Error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });

    logger.info(`${SERVICE_NAME} HTTP server started on port ${port}`);

    return { server };

  } catch (error) {
    logger.error(`${SERVICE_NAME} Bootstrap failed`, { error });
    throw error;
  }
}

export async function shutdown(server: Server): Promise<void> {
  logger.info(`${SERVICE_NAME} Starting shutdown process`);

  try {
    // Cerrar servidor HTTP
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
    logger.info(`${SERVICE_NAME} HTTP server closed`);

    // Desconectar MongoDB
    await disconnectMongo();
    logger.info(`${SERVICE_NAME} MongoDB connection closed`);

    logger.info(`${SERVICE_NAME} Shutdown completed successfully`);

  } catch (error) {
    logger.error(`${SERVICE_NAME} Error during shutdown`, { error });
    throw error;
  }
}

async function validateCriticalEnvironment(): Promise<void> {
  const requiredVars = [
    'MONGO_URI',
    'SIGNER_PRIVATE_KEY',
    'CHAIN_ID',
    'VERIFYING_CONTRACT'
  ];

  const missing = requiredVars.filter(varName => !process.env[varName]);
  
  if (missing.length > 0) {
    throw new AppError(
      `Missing required environment variables: ${missing.join(', ')}`,
      'MISSING_ENV_VARS',
      500
    );
  }

  // Validar formato de variables críticas
  const chainId = process.env.CHAIN_ID;
  if (chainId && isNaN(parseInt(chainId, 10))) {
    throw new AppError(
      'CHAIN_ID must be a valid number',
      'INVALID_CHAIN_ID',
      500
    );
  }

  const verifyingContract = process.env.VERIFYING_CONTRACT;
  if (verifyingContract && !verifyingContract.match(/^0x[a-fA-F0-9]{40}$/)) {
    throw new AppError(
      'VERIFYING_CONTRACT must be a valid Ethereum address',
      'INVALID_CONTRACT_ADDRESS',
      500
    );
  }

  logger.info(`${SERVICE_NAME} Critical environment variables validated`);
}