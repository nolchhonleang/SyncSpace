import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';

const root = process.env.LOCAL_STORAGE_DIR ?? path.join(process.cwd(), 'uploads');

export class LocalStorage {
  constructor() {
    fs.mkdirSync(root, { recursive: true });
  }

  async put(key: string, body: Buffer, _contentType: string) {
    const full = path.join(root, key);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, body);
  }

  async getStream(key: string): Promise<Readable> {
    const full = path.join(root, key);
    if (!fs.existsSync(full)) throw new Error('Object not found');
    return fs.createReadStream(full);
  }

  async delete(key: string) {
    const full = path.join(root, key);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  }

  resolvePath(key: string) {
    return path.join(root, key);
  }
}
