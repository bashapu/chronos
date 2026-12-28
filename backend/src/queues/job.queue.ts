
import { Queue } from "bullmq";
import { redisConnection } from "../config/redis.js";

export const jobsQueue = new Queue("chronos-jobs", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 1000,
    },
    removeOnComplete: 1000,
    removeOnFail: false,
  },
});
