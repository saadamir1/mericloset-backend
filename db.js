const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

async function connectDatabase() {
  const uri = process.env.CONNECTION_STRING;
  const forceMemory = process.env.DEMO_MEMORY_DB === '1';

  if (uri && !forceMemory) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
      return { mode: 'configured' };
    } catch (err) {
      console.warn('Configured Mongo unavailable, starting local demo database:', err.message);
    }
  }

  const systemBinary = process.env.MONGOMS_SYSTEM_BINARY
    || (fs.existsSync('D:\\MYAPPS\\mongodb\\bin\\mongod.exe') ? 'D:\\MYAPPS\\mongodb\\bin\\mongod.exe' : '');
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const downloadDir = process.env.MONGOMS_DOWNLOAD_DIR || 'D:\\MYAPPS\\caches\\mongodb-binaries';
  fs.mkdirSync(downloadDir, { recursive: true });
  process.env.MONGOMS_DOWNLOAD_DIR = downloadDir;
  if (systemBinary) {
    process.env.MONGOMS_SYSTEM_BINARY = systemBinary;
    process.env.MONGOMS_VERSION = process.env.MONGOMS_VERSION || '7.0.16';
  }

  const mem = await MongoMemoryServer.create({
    instance: { dbName: 'mericloset' },
    binary: systemBinary ? { systemBinary } : undefined,
  });
  await mongoose.connect(mem.getUri());
  return { mode: 'memory', memoryServer: mem };
}

module.exports = { connectDatabase };
