import http from 'node:http';
import { createApp } from './app.js';
import { envConfig } from './config/env.config.js';

let server: http.Server | null = null;
let isShuttingDown = false;

function shutdown(signal: string, exitCode = 0): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.info(`[${envConfig.appName}] Received ${signal}. Shutting down gracefully...`);

  if (!server) {
    process.exit(exitCode);
  }

  const forceTimer = setTimeout(() => {
    console.error(`[${envConfig.appName}] Shutdown timed out; forcing exit.`);
    process.exit(1);
  }, envConfig.shutdownTimeoutMs);
  forceTimer.unref();

  server.close((err) => {
    clearTimeout(forceTimer);
    if (err) {
      console.error(`[${envConfig.appName}] Error closing server:`, err);
      process.exit(1);
    }
    console.info(`[${envConfig.appName}] HTTP server closed.`);
    process.exit(exitCode);
  });
}

function startServer(): void {
  const app = createApp();
  server = http.createServer(app);

  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error(`[${envConfig.appName}] Server startup error:`, error.message);
    process.exit(1);
  });

  server.listen(envConfig.port, () => {
    console.info(
      `[${envConfig.appName}] Listening on http://localhost:${envConfig.port} (${envConfig.nodeEnv})`,
    );
  });
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('unhandledRejection', (reason) => {
  console.error(`[${envConfig.appName}] Unhandled rejection:`, reason);
  shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (error) => {
  console.error(`[${envConfig.appName}] Uncaught exception:`, error);
  shutdown('uncaughtException', 1);
});

startServer();
