import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { fileURLToPath, URL } from "node:url";
import SwaggerParser from "@apidevtools/swagger-parser";
import appModule from "../dist/app.js";
import { jobsQueue } from "../dist/queues/job.queue.js";

const app = appModule.default ?? appModule;
let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  await jobsQueue.close();
});

test("OpenAPI document validates and Swagger UI describes the live API", async () => {
  const validatedDocument = await SwaggerParser.validate(
    fileURLToPath(new URL("../openapi.json", import.meta.url)),
  );
  assert.equal(validatedDocument.openapi, "3.1.0");

  const documentResponse = await globalThis.fetch(`${baseUrl}/api/openapi.json`);
  assert.equal(documentResponse.status, 200);
  const document = await documentResponse.json();
  assert.ok(document.paths["/api/jobs/{id}/schedule"]);
  assert.ok(document.paths["/api/jobs/{id}/executions"]);

  const docs = await globalThis.fetch(`${baseUrl}/api/docs/`);
  assert.equal(docs.status, 200);
  assert.match(docs.headers.get("content-type"), /text\/html/);
  assert.match(await docs.text(), /swagger-ui/);
});
