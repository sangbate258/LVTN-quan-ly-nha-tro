import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient, type Prisma } from '../../generated/prisma/client.js';
import { env } from './env.js';

const adapter = new PrismaMariaDb({
  host: env.DATABASE_HOST,
  port: env.DATABASE_PORT,
  user: env.DATABASE_USER,
  password: env.DATABASE_PASSWORD,
  database: env.DATABASE_NAME,
  allowPublicKeyRetrieval:
    env.DATABASE_HOST === 'localhost' || env.DATABASE_HOST === '127.0.0.1',
});

const basePrisma = new PrismaClient({ adapter });

type PostCommitHook = () => void | Promise<void>;
const txPostCommitStorage = new AsyncLocalStorage<PostCommitHook[]>();

function runHookSafely(hook: PostCommitHook): void {
  void Promise.resolve()
    .then(() => hook())
    .catch((err: unknown) => {
      console.error(
        '[POST_COMMIT_HOOK_ERROR]',
        err instanceof Error ? err.message : 'Unknown post-commit hook error',
      );
    });
}

/** Đăng ký tác vụ phụ (như gửi push) chỉ chạy sau khi transaction hiện tại commit thành công. */
export function registerPostCommitHook(hook: PostCommitHook): void {
  const hooks = txPostCommitStorage.getStore();
  if (hooks) {
    hooks.push(hook);
  } else {
    runHookSafely(hook);
  }
}

const wrappedTransaction = (async (arg: unknown, options?: unknown) => {
  if (typeof arg === 'function') {
    const hooks: PostCommitHook[] = [];
    const result = await txPostCommitStorage.run(hooks, () =>
      basePrisma.$transaction(
        arg as Parameters<typeof basePrisma.$transaction>[0],
        options as Parameters<typeof basePrisma.$transaction>[1],
      ),
    );
    for (const hook of hooks) {
      runHookSafely(hook);
    }
    return result;
  }
  return basePrisma.$transaction(
    arg as Parameters<typeof basePrisma.$transaction>[0],
    options as Parameters<typeof basePrisma.$transaction>[1],
  );
}) as typeof basePrisma.$transaction;

export const prisma = new Proxy(basePrisma, {
  get(target, prop) {
    if (prop === '$transaction') {
      return wrappedTransaction;
    }
    const value = Reflect.get(target, prop, target);
    return typeof value === 'function' ? value.bind(target) : value;
  },
}) as typeof basePrisma;

export type DbClient = typeof basePrisma | Prisma.TransactionClient;
