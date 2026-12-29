import assert from "node:assert/strict";
import test from "node:test";

const developmentPreviewMeta =
  /<meta(?=[^>]*\bname=["']codex-preview["'])(?=[^>]*\bcontent=["']development["'])[^>]*>/i;

test("renders development preview metadata", { timeout: 60_000 }, async (t) => {
  const target = process.env.VIVACLIN_TEST_TARGET || "vinext";
  assert.ok(["vinext", "next"].includes(target), "Unknown rendering target");

  let response;
  if (target === "next") {
    const { default: next } = await import("next");
    const { createServer } = await import("node:http");
    const { fileURLToPath } = await import("node:url");
    const app = next({
      dev: false,
      dir: fileURLToPath(new URL("..", import.meta.url)),
      hostname: "127.0.0.1",
    });
    let server;
    t.after(async () => {
      if (server?.listening) {
        server.closeAllConnections();
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      }
      await app.close();
    });
    await app.prepare();
    server = createServer(app.getRequestHandler());
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    response = await fetch(`http://127.0.0.1:${server.address().port}/`, {
      headers: { accept: "text/html" },
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });
  } else {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  response = await worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
  }

  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("content-type") ?? "",
    /^text\/html\b/i,
  );
  assert.match(await response.text(), developmentPreviewMeta);
});
