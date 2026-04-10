import { redisConfig } from '../config/redis';

/**
 * Handles Redis-based rate limiting for specific actions like login or password reset.
 */
export const rateLimiter = {
  /**
   * Increment attempt count and check if limit is exceeded.
   * @param key Redis key (e.g., 'login:user@example.com')
   * @param limit Max allowed attempts
   * @param expiry Expiry in seconds
   */
  async checkLimit(key: string, limit: number, expiry: number): Promise<{ exceeded: boolean, attempts: number, remaining: number }> {
    const attempts = await redisConfig.incr(key);
    
    if (attempts === 1) {
      await redisConfig.expire(key, expiry);
    }

    return {
      exceeded: attempts > limit,
      attempts,
      remaining: Math.max(0, limit - attempts)
    };
  },

  /**
   * Get current attempts without incrementing
   */
  async getAttempts(key: string): Promise<number> {
    const val = await redisConfig.get(key);
    return val ? parseInt(val) : 0;
  },

  /**
   * Reset attempts (e.g., on successful login)
   */
  async reset(key: string): Promise<void> {
    await redisConfig.del(key);
  }
};
