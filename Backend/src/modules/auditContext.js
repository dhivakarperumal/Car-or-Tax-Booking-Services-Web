const { AsyncLocalStorage } = require("node:async_hooks");

const requestContext = new AsyncLocalStorage();

function runWithRequestContext(request, next) {
  return requestContext.run(request, next);
}

function getAuditUserId() {
  const userId = requestContext.getStore()?.auth?.user_id;
  return typeof userId === "string" && userId.trim() ? userId.trim() : null;
}

module.exports = { runWithRequestContext, getAuditUserId };
