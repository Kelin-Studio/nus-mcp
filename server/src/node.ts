/** Run the server on your own machine: `npm run serve`, then connect a client to http://localhost:8787/mcp */
import { createServer as createHttpServer } from "node:http";
import { handleMcpRequest } from "./handler";

const port = Number(process.env.PORT ?? 8787);

createHttpServer(async (incoming, outgoing) => {
  if (!incoming.url?.startsWith("/mcp")) {
    outgoing.writeHead(404, { "content-type": "text/plain" }).end("POST MCP requests to /mcp\n");
    return;
  }
  const chunks: Buffer[] = [];
  for await (const c of incoming) chunks.push(c as Buffer);
  const body = Buffer.concat(chunks);
  const headers = new Headers();
  for (const [k, v] of Object.entries(incoming.headers)) if (typeof v === "string") headers.set(k, v);
  const req = new Request(`http://${incoming.headers.host ?? "localhost"}${incoming.url}`, {
    method: incoming.method,
    headers,
    body: incoming.method === "POST" ? body : undefined,
  });
  const res = await handleMcpRequest(req);
  outgoing.writeHead(res.status, Object.fromEntries(res.headers));
  outgoing.end(Buffer.from(await res.arrayBuffer()));
}).listen(port, () => console.log(`nus-mcp listening on http://localhost:${port}/mcp`));
