import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { URL } from "node:url";
import console from "node:console";

const testDatabaseUrl = process.env.CHRONOS_TEST_DATABASE_URL;
const testRedisUrl = process.env.CHRONOS_TEST_REDIS_URL;

if (!testDatabaseUrl || !testRedisUrl) {
  console.error(
    "Set CHRONOS_TEST_DATABASE_URL and CHRONOS_TEST_REDIS_URL to the dedicated test services.",
  );
  process.exit(1);
}

let databaseUrl;
let redisUrl;

try {
  databaseUrl = new URL(testDatabaseUrl);
  redisUrl = new URL(testRedisUrl);
} catch {
  console.error("The ChronOS test service URLs are invalid.");
  process.exit(1);
}

if (databaseUrl.pathname !== "/chronos_test" || redisUrl.port !== "6380") {
  console.error(
    "Tests require database chronos_test and the dedicated Redis port 6380.",
  );
  process.exit(1);
}

const env = {
  ...process.env,
  DATABASE_URL: testDatabaseUrl,
  REDIS_URL: testRedisUrl,
};
const testFiles = readdirSync(new URL(".", import.meta.url))
  .filter((fileName) => fileName.endsWith(".test.mjs"))
  .map((fileName) => join("tests", fileName));

for (const [command, args] of [
  ["npm", ["run", "build"]],
  ["npm", ["run", "migrate"]],
  [process.execPath, ["--test", ...testFiles]],
]) {
  const result = spawnSync(command, args, {
    env,
    stdio: "inherit",
  });

  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
