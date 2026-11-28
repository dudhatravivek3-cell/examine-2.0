import mongoose from 'mongoose';
import { envConfig, maskMongoUri, validateMongoUri } from './env.config.js';

export type DatabaseState = 'disconnected' | 'connected' | 'connecting' | 'disconnecting';

export interface DatabaseStatus {
  readonly state: DatabaseState;
  readonly readyState: number;
}

const READY_STATE_MAP: Record<number, DatabaseState> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;

function registerConnectionListeners(): void {
  if (listenersRegistered) {
    return;
  }
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.info(`[${envConfig.appName}] MongoDB connected.`);
  });

  mongoose.connection.on('reconnected', () => {
    console.info(`[${envConfig.appName}] MongoDB reconnected.`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn(`[${envConfig.appName}] MongoDB disconnected.`);
  });

  mongoose.connection.on('error', (error: Error) => {
    console.error(`[${envConfig.appName}] MongoDB connection error:`, error.message);
  });
}

export function getDatabaseStatus(): DatabaseStatus {
  const readyState = mongoose.connection.readyState;
  return {
    state: READY_STATE_MAP[readyState] ?? 'disconnected',
    readyState,
  };
}

export async function connectDatabase(uriOverride?: string): Promise<typeof mongoose> {
  const uri = validateMongoUri(uriOverride ?? envConfig.mongoUri);
  registerConnectionListeners();

  try {
    console.info(`[${envConfig.appName}] Connecting to MongoDB (${maskMongoUri(uri)})...`);
    return await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[${envConfig.appName}] Initial MongoDB connection failed:`, message);
    throw error;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  try {
    await mongoose.disconnect();
    console.info(`[${envConfig.appName}] MongoDB connection closed.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[${envConfig.appName}] Error closing MongoDB connection:`, message);
    throw error;
  }
}
