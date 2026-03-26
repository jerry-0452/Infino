import Redis from "ioredis";

export const redisConfig = new Redis({
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: null, // Critical for BullMQ
});

redisConfig.on("connect", () => {
  console.log("✅ Redis connected");
});

redisConfig.on("error", (err) => {
  console.error("❌ Redis error:", err);
});
