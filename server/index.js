"use strict";

const { createServer: createHttpServer } = require("node:http");

const integrationUnavailable = {
  safeWAuth: {
    status: 503,
    body: {
      code: "SAFEW_AUTH_NOT_CONFIGURED",
      message: "SafeW 身份验证服务尚未配置。",
    },
  },
  availability: {
    status: 503,
    body: {
      code: "SPACESHIP_ADAPTER_PENDING",
      message: "Spaceship 可用性查询尚未接入；未执行购买。",
    },
  },
  domains: {
    status: 503,
    body: {
      code: "DOMAIN_SERVICE_NOT_CONFIGURED",
      message: "域名资产服务尚未配置。",
    },
  },
  orders: {
    status: 503,
    body: {
      code: "ORDER_SERVICE_NOT_CONFIGURED",
      message: "订单服务尚未配置；未创建订单或发起购买。",
    },
  },
  subdomainClaim: {
    status: 503,
    body: {
      code: "SUBDOMAIN_CLAIM_NOT_CONFIGURED",
      message: "二级域名领取服务尚未配置；未创建域名。",
    },
  },
};

const routes = new Map([
  ["GET /health", {
    status: 200,
    body: {
      status: "ok",
      integrations: {
        safeWAuth: "pending",
        spaceship: "pending",
        domains: "pending",
        orders: "pending",
        subdomains: "pending",
      },
    },
  }],
  ["POST /api/safew/auth", integrationUnavailable.safeWAuth],
  ["POST /api/v1/domains/availability", integrationUnavailable.availability],
  ["GET /api/v1/domains", integrationUnavailable.domains],
  ["GET /api/v1/orders", integrationUnavailable.orders],
  ["POST /api/v1/orders", integrationUnavailable.orders],
  ["POST /api/v1/subdomains/claims", integrationUnavailable.subdomainClaim],
]);

function normalizeSubdomainSuffix(value) {
  const suffix = String(value).trim().toLowerCase().replace(/^\./, "").replace(/\.$/, "");
  const labels = suffix.split(".");
  if (
    labels.length < 2 ||
    suffix.length > 253 ||
    labels[labels.length - 1].length < 2 ||
    labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
  ) {
    return "";
  }
  return `.${suffix}`;
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

function createApiServer({ allowedOrigins = [], freeSubdomainSuffixes = [] } = {}) {
  const originAllowlist = new Set(allowedOrigins);

  return createHttpServer((request, response) => {
    const origin = request.headers.origin;
    if (origin) {
      if (!originAllowlist.has(origin)) {
        request.resume();
        sendJson(response, 403, {
          code: "ORIGIN_NOT_ALLOWED",
          message: "请求来源不在允许列表中。",
        });
        return;
      }
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      response.setHeader("Access-Control-Allow-Headers", "Content-Type, X-SafeW-Init-Data");
      response.setHeader("Vary", "Origin");
    }

    if (request.method === "OPTIONS") {
      request.resume();
      response.writeHead(204, { "Cache-Control": "no-store" });
      response.end();
      return;
    }

    const pathname = new URL(request.url, "http://localhost").pathname;
    if (request.method === "GET" && pathname === "/api/v1/subdomains/options") {
      request.resume();
      if (freeSubdomainSuffixes.length === 0) {
        sendJson(response, 503, {
          code: "SUBDOMAIN_OPTIONS_NOT_CONFIGURED",
          message: "可领取后缀尚未由服务端配置。",
        });
        return;
      }
      const suffixes = freeSubdomainSuffixes.map(normalizeSubdomainSuffix);
      if (suffixes.some((suffix) => !suffix)) {
        sendJson(response, 500, {
          code: "SUBDOMAIN_OPTIONS_INVALID",
          message: "服务端可领取后缀配置无效。",
        });
        return;
      }
      sendJson(response, 200, { suffixes: [...new Set(suffixes)] });
      return;
    }

    const route = routes.get(`${request.method} ${pathname}`);
    request.resume();
    if (!route) {
      sendJson(response, 404, {
        code: "NOT_FOUND",
        message: "未找到该 API 路由。",
      });
      return;
    }

    sendJson(response, route.status, route.body);
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 8080);
  const allowedOrigins = String(process.env.QTDNS_ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const freeSubdomainSuffixes = String(process.env.QTDNS_FREE_DOMAIN_SUFFIXES || "")
    .split(",")
    .map((suffix) => suffix.trim())
    .filter(Boolean);
  createApiServer({ allowedOrigins, freeSubdomainSuffixes }).listen(port, "0.0.0.0", () => {
    console.log(`QTDNS API scaffold listening on port ${port}`);
  });
}

module.exports = { createApiServer };
