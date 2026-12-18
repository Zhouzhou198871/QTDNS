"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createApiServer } = require("./index.js");

async function startServer(t, options) {
  const server = createApiServer(options);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test("health reports integrations as pending without exposing credentials", async (t) => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, "ok");
  assert.equal(body.integrations.spaceship, "pending");
  assert.equal("apiKey" in body, false);
});

test("purchase endpoints remain unavailable until configured", async (t) => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/v1/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: [{ domain: "example.com", years: 1 }] }),
  });
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.code, "ORDER_SERVICE_NOT_CONFIGURED");
  assert.match(body.message, /未创建订单或发起购买/);
});

test("subdomain options expose only explicitly configured suffixes", async (t) => {
  const baseUrl = await startServer(t, {
    freeSubdomainSuffixes: ["free.example", ".domains.example"],
  });
  const response = await fetch(`${baseUrl}/api/v1/subdomains/options`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.suffixes, [".free.example", ".domains.example"]);
});

test("subdomain claims stay disabled until a claim service is implemented", async (t) => {
  const baseUrl = await startServer(t, { freeSubdomainSuffixes: ["free.example"] });
  const response = await fetch(`${baseUrl}/api/v1/subdomains/claims`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ domain: "demo.free.example" }),
  });
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.code, "SUBDOMAIN_CLAIM_NOT_CONFIGURED");
  assert.match(body.message, /未创建域名/);
});

test("CORS rejects origins outside the configured allowlist", async (t) => {
  const baseUrl = await startServer(t, { allowedOrigins: ["https://app.example"] });
  const response = await fetch(`${baseUrl}/health`, {
    headers: { Origin: "https://untrusted.example" },
  });
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.equal(body.code, "ORIGIN_NOT_ALLOWED");
});
