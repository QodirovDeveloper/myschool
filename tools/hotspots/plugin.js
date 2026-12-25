// Dev server only. The hotspot tool (tools/hotspots/detect.js) runs in the browser and
// posts its results here:
//   POST /__hotspots/<book-id>        → public/hotspots/<book-id>.json (the reader's data)
//   POST /__hotspots/scan/<book-id>   → tools/hotspots/cache/<book-id>.json (raw scan, not in git)
import { mkdirSync, writeFileSync } from "node:fs";

// Book ids like elementary-sb or kids-5-cb.
const ROUTE = /^\/(scan\/)?([a-z0-9]+(?:-[a-z0-9]+)*-(?:sb|wb|cb|tb))$/;

export default function saveHotspots() {
  return {
    name: "save-hotspots",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__hotspots", (req, res) => {
        const m = ROUTE.exec(req.url ?? "");
        if (req.method !== "POST" || !m) {
          res.statusCode = 400;
          res.end("POST /__hotspots/<book-id> or /__hotspots/scan/<book-id>");
          return;
        }
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          try {
            JSON.parse(body);
          } catch {
            res.statusCode = 400;
            res.end("not JSON");
            return;
          }
          const dir = m[1] ? "tools/hotspots/cache" : "public/hotspots";
          mkdirSync(dir, { recursive: true });
          writeFileSync(`${dir}/${m[2]}.json`, body);
          res.end("ok");
        });
      });
    },
  };
}
