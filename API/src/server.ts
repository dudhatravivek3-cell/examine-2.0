import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { envConfig, validateAuthConfig } from './config/env.config.js';

let server: http.Server | null = null;
let isShuttingDown = false;

async function closeHttpServer(activeServer: http.Server | null): Promise<void> {
  if (!activeServer || !activeServer.listening) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    activeServer.close((err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
  console.info(`[${envConfig.appName}] HTTP server closed.`);
}

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.info(`[${envConfig.appName}] Received ${signal}. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error(`[${envConfig.appName}] Shutdown timed out; forcing exit.`);
    process.exit(1);
  }, envConfig.shutdownTimeoutMs);
  forceTimer.unref();

  try {
    await closeHttpServer(server);
    await disconnectDatabase();
    clearTimeout(forceTimer);
    process.exit(exitCode);
  } catch (error) {
    clearTimeout(forceTimer);
    console.error(`[${envConfig.appName}] Error during graceful shutdown:`, error);
    process.exit(1);
  }
}

async function startServer(): Promise<void> {
  try {
    validateAuthConfig();
    await connectDatabase();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[${envConfig.appName}] Startup aborted before HTTP listen: ${message}`);
    process.exit(1);
  }

  const app = createApp();
  server = http.createServer(app);

  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(`[${envConfig.appName}] Server startup error:`, error.message);
    void shutdown('serverError', 1);
  });

  server.listen(envConfig.port, () => {
    console.info(
      `[${envConfig.appName}] Listening on http://localhost:${envConfig.port} (${envConfig.nodeEnv})`,
    );
  });
}

process.on('SIGINT', () => void shutdown('SIGINT', 0));
process.on('SIGTERM', () => void shutdown('SIGTERM', 0));
process.on('unhandledRejection', (reason) => {
  console.error(`[${envConfig.appName}] Unhandled rejection:`, reason);
  void shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (error) => {
  console.error(`[${envConfig.appName}] Uncaught exception:`, error);
  void shutdown('uncaughtException', 1);
});

void startServer();
