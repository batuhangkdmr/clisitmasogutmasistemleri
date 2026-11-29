const { createServer } = require("node:http");
const next = require("next");

const port = Number(process.env.PORT || 3000);
const canonicalHost = "clisitmasogutmasistemleri.com";
const wwwHost = `www.${canonicalHost}`;
const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((request, response) => {
    const host = request.headers.host?.toLowerCase().split(":")[0];
    const protocol = request.headers["x-forwarded-proto"];
    if ((request.method === "GET" || request.method === "HEAD") &&
      (host === wwwHost || (host === canonicalHost && protocol === "http"))) {
      const path = request.url?.startsWith("/") ? request.url : "/";
      response.writeHead(301, { Location: `https://${canonicalHost}${path}` }).end();
      return;
    }
    handle(request, response).catch((error) => {
      console.error(error);
      if (response.headersSent) {
        response.destroy();
        return;
      }
      response.statusCode = 500;
      response.end("Internal Server Error");
    });
  }).listen(port);
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
