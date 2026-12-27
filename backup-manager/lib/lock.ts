import { open, stat, unlink } from "node:fs/promises";

export async function acquireFileLock(lockPath: string, staleMs = 2 * 60 * 60 * 1000): Promise<() => Promise<void>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const handle = await open(lockPath, "wx");
      await handle.writeFile(`${process.pid}\n${new Date().toISOString()}\n`);
      await handle.close();
      let released = false;
      return async () => {
        if (released) return;
        released = true;
        await unlink(lockPath).catch(() => undefined);
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const info = await stat(lockPath).catch(() => null);
      if (!info || Date.now() - info.mtimeMs <= staleMs) {
        throw new Error("Another backup execution is already running");
      }
      await unlink(lockPath).catch(() => undefined);
    }
  }
  throw new Error("Another backup execution is already running");
}
