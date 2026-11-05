const Redis = require('ioredis');

const REDIS_HOST = process.env.REDIS_HOST || '127.0.0.1';
const REDIS_PORT = Number(process.env.REDIS_PORT) || 6379;
const REDIS_PASSWORD = process.env.REDIS_PASSWORD || undefined;

let redis = null;
let isRedisConnected = false;
let hasLoggedFailure = false;

try {
  redis = new Redis({
    host: REDIS_HOST,
    port: REDIS_PORT,
    password: REDIS_PASSWORD,
    maxRetriesPerRequest: 1,
    enableReadyCheck: true,
    connectTimeout: 2000,
    retryStrategy(times) {
      if (times > 5) {
        if (!hasLoggedFailure) {
          console.warn('[Redis] Unable to connect after 5 retries. Running in DB-fallback mode.');
          hasLoggedFailure = true;
        }
        return 5000; // Keep checking occasionally every 5s without crashing
      }
      return 1000;
    },
    lazyConnect: false,
  });

  redis.on('connect', () => {
    isRedisConnected = true;
    hasLoggedFailure = false;
    console.log(`[Redis] Connected to Redis server at ${REDIS_HOST}:${REDIS_PORT}`);
  });

  redis.on('ready', () => {
    isRedisConnected = true;
  });

  redis.on('error', (err) => {
    isRedisConnected = false;
    if (!hasLoggedFailure) {
      console.warn(`[Redis] Connection warning (${err.code || err.message}). App will fallback to MySQL.`);
      hasLoggedFailure = true;
    }
  });

  redis.on('close', () => {
    isRedisConnected = false;
  });
} catch (err) {
  console.warn('[Redis] Initialization warning:', err.message);
}

/**
 * Cache-aside helper: tries to get from Redis, falls back to fetchFn, caches result with TTL.
 * @param {string} key - Cache key
 * @param {number} ttlSeconds - Expiration time in seconds
 * @param {Function} fetchFn - Async function returning fresh data if cache miss
 * @returns {Promise<any>}
 */
async function getOrSetCache(key, ttlSeconds, fetchFn) {
  if (redis && isRedisConnected) {
    try {
      const cached = await redis.get(key);
      if (cached !== null && cached !== undefined) {
        try {
          return JSON.parse(cached);
        } catch {
          return cached;
        }
      }
    } catch (err) {
      console.warn(`[Redis] GET failed for key "${key}":`, err.message);
    }
  }

  // Cache MISS or Redis down -> execute original query
  const freshData = await fetchFn();

  if (redis && isRedisConnected && freshData !== undefined && freshData !== null) {
    try {
      const valueToStore = typeof freshData === 'string' ? freshData : JSON.stringify(freshData);
      if (ttlSeconds && ttlSeconds > 0) {
        await redis.set(key, valueToStore, 'EX', ttlSeconds);
      } else {
        await redis.set(key, valueToStore);
      }
    } catch (err) {
      console.warn(`[Redis] SET failed for key "${key}":`, err.message);
    }
  }

  return freshData;
}

/**
 * Invalidate one or more specific cache keys.
 * @param {...string} keys - Cache keys to delete
 */
async function invalidateCache(...keys) {
  const filteredKeys = keys.filter(Boolean);
  if (!redis || !isRedisConnected || filteredKeys.length === 0) return;
  try {
    await redis.del(...filteredKeys);
  } catch (err) {
    console.warn('[Redis] DEL failed:', err.message);
  }
}

/**
 * Invalidate all keys matching a pattern (e.g. "explore:canteen:*").
 * @param {string} pattern - Key pattern
 */
async function invalidatePattern(pattern) {
  if (!redis || !isRedisConnected || !pattern) return;
  try {
    const keys = await redis.keys(pattern);
    if (keys && keys.length > 0) {
      await redis.del(...keys);
    }
  } catch (err) {
    console.warn(`[Redis] Invalidate pattern failed for "${pattern}":`, err.message);
  }
}

module.exports = {
  redis,
  getOrSetCache,
  invalidateCache,
  invalidatePattern,
  isCacheActive: () => isRedisConnected,
};

