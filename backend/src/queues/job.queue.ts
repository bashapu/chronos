
import { Queue } from "bullmq";
import { redisConnection } from "../config/redis.js";

export const jobsQueue = new Queue("chronos-jobs", {
  connection: redisConnection,
});
