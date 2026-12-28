
import "dotenv/config";

const redisUrl = process.env.REDIS_URL;

export const redisConnection = redisUrl
    ? (() => {
          const url = new URL(redisUrl);

          return {
              host: url.hostname,
              port: Number(url.port || 6379),
              ...(url.username
                  ? { username: decodeURIComponent(url.username) }
                  : {}),
              ...(url.password
                  ? { password: decodeURIComponent(url.password) }
                  : {}),
              ...(url.protocol === "rediss:"
                  ? { tls: {} }
                  : {}),
          };
      })()
    : {
          host: process.env.REDIS_HOST || "localhost",
          port: Number(process.env.REDIS_PORT || 6379),
      };
