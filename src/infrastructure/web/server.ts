import http from 'http';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { createLogger } from '../../config/logger';
import { env } from '../../config/env';
import { getHealth } from '../../healthcheck';
import { healthy, summarize } from '../health';
import { dbHealth } from '../db/mongoose';
import { STARTED_AT } from '../../version';
import { buildApiRouter } from './routes';

const log = createLogger('web');

/**
 * Creates and configures the Express application with middlewares and routes.
 * @returns Configured Express app
 */
export function createApp(): express.Express {
  const app = express();

  // Basic security and parsing middlewares
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Trust proxy for proper IP handling
  app.set('trust proxy', true);

  // Root endpoint
  app.get('/', (req, res) => {
    res.json({
      name: 'nft-mint-service',
      env: env.NODE_ENV
    });
  });

  // Health check endpoint
  app.get('/health', async (req, res) => {
    try {
      const dbInfo = await dbHealth();
      const dbOk = dbInfo.status === 'healthy';
      const dependencies = [healthy('db', 'mongo', dbInfo)];
      
      res.json({
        ...getHealth({ dbOk }),
        infra: summarize(dependencies),
        startedAt: STARTED_AT
      });
    } catch (error) {
      log.error('Health check failed', { error: error instanceof Error ? error.message : 'unknown' });
      res.status(503).json({
        status: 'unhealthy',
        error: 'health_check_failed'
      });
    }
  });

  // Mount API router
  app.use('/nft', buildApiRouter());

  // 404 handler
  app.use('*', (req, res) => {
    res.status(404).json({
      error: 'not_found',
      path: req.path
    });
  });

  // Error handler
  app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    // Check if error has AppError structure
    if (error && typeof error.code === 'string' && typeof error.httpStatus === 'number') {
      return res.status(error.httpStatus).json({
        error: error.code,
        message: error.message
      });
    }

    // Generic error - don't leak stack traces in production
    log.error('Unhandled error', { 
      error: error instanceof Error ? error.message : 'unknown',
      path: req.path,
      method: req.method
    });
    
    res.status(500).json({
      error: 'internal_error'
    });
  });

  return app;
}

/**
 * Starts the HTTP server on the specified port.
 * @param port Port number to listen on
 * @returns Promise resolving to the HTTP server instance
 */
export async function startServer(port = Number(env.PORT)): Promise<http.Server> {
  const app = createApp();
  const server = http.createServer(app);

  return new Promise((resolve, reject) => {
    server.listen(port, (error?: Error) => {
      if (error) {
        log.error('Failed to start server', { port, error: error.message });
        reject(error);
      } else {
        log.info('Server started successfully', { 
          port, 
          env: env.NODE_ENV,
          pid: process.pid
        });
        resolve(server);
      }
    });
  });
}

/**
 * Gracefully stops the HTTP server.
 * @param server HTTP server instance to stop
 * @returns Promise resolving when server is closed
 */
export async function stopServer(server: http.Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error?: Error) => {
      if (error) {
        log.error('Error stopping server', { error: error.message });
        reject(error);
      } else {
        log.info('Server stopped successfully');
        resolve();
      }
    });
  });
}