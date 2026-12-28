import { stdin as input, stdout as output } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { bootstrapSuperAdmin } from '../services/bootstrap-admin.service.js';
import { AppError } from '../utils/app-error.js';

interface ParsedCliArgs {
  name?: string;
  email?: string;
}

function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  const parsed: ParsedCliArgs = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--password' || arg?.startsWith('--password=')) {
      throw new Error(
        'Passing --password as a CLI argument is disallowed for security. Use interactive prompt or BOOTSTRAP_ADMIN_PASSWORD.',
      );
    }
    if (arg === '--name' && argv[i + 1]) {
      parsed.name = argv[++i];
    } else if (arg?.startsWith('--name=')) {
      parsed.name = arg.slice('--name='.length);
    } else if (arg === '--email' && argv[i + 1]) {
      parsed.email = argv[++i];
    } else if (arg?.startsWith('--email=')) {
      parsed.email = arg.slice('--email='.length);
    }
  }

  return parsed;
}

async function promptPasswordHidden(promptText: string): Promise<string> {
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    throw new Error(
      'Interactive TTY unavailable for hidden password prompt. Set BOOTSTRAP_ADMIN_PASSWORD in environment.',
    );
  }

  output.write(promptText);
  return await new Promise<string>((resolve, reject) => {
    let value = '';
    const wasRaw = input.isRaw;
    input.setRawMode(true);
    input.resume();
    input.setEncoding('utf8');

    const cleanup = (): void => {
      input.removeListener('data', onData);
      input.setRawMode(Boolean(wasRaw));
      input.pause();
    };

    const onData = (chunk: string): void => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          output.write('\n');
          cleanup();
          resolve(value);
          return;
        }
        if (ch === '\u0003') {
          output.write('\n');
          cleanup();
          reject(new Error('Bootstrap cancelled by user.'));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
          }
          continue;
        }
        value += ch;
      }
    };

    input.on('data', onData);
  });
}

async function resolveBootstrapInputs(): Promise<{
  name: string;
  email: string;
  password: string;
}> {
  const cli = parseCliArgs(process.argv.slice(2));

  let name = cli.name ?? process.env['BOOTSTRAP_ADMIN_NAME'] ?? '';
  let email = cli.email ?? process.env['BOOTSTRAP_ADMIN_EMAIL'] ?? '';
  let password = process.env['BOOTSTRAP_ADMIN_PASSWORD'] ?? '';

  const needsTextPrompt = !name.trim() || !email.trim();
  if (needsTextPrompt) {
    if (!input.isTTY) {
      throw new Error(
        'Missing admin name/email. Provide --name/--email or set BOOTSTRAP_ADMIN_NAME and BOOTSTRAP_ADMIN_EMAIL.',
      );
    }
    const rl = createInterface({ input, output });
    try {
      if (!name.trim()) {
        name = await rl.question('Super Admin Name: ');
      }
      if (!email.trim()) {
        email = await rl.question('Super Admin Email: ');
      }
    } finally {
      rl.close();
    }
  }

  if (!password) {
    password = await promptPasswordHidden('Super Admin Password (min 8 chars): ');
  }

  return { name, email, password };
}

async function main(): Promise<void> {
  let exitCode = 0;

  try {
    const credentials = await resolveBootstrapInputs();
    await connectDatabase();

    const created = await bootstrapSuperAdmin(credentials);
    console.info('[examine-v2-api] Super admin created successfully:', {
      id: created.id,
      name: created.name,
      email: created.email,
      role: created.role,
      isActive: created.isActive,
    });
  } catch (error) {
    exitCode = 1;
    if (error instanceof AppError && error.details?.length) {
      const detailSummary = error.details.map((d) => `${d.field}: ${d.message}`).join('; ');
      console.error(`[examine-v2-api] Bootstrap failed: ${error.message} (${detailSummary})`);
    } else {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[examine-v2-api] Bootstrap failed: ${message}`);
    }
  } finally {
    await disconnectDatabase().catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[examine-v2-api] Warning: failed to close database connection: ${msg}`);
    });
  }

  process.exit(exitCode);
}

void main();
