// Vercel's entry point. If a setting is wrong, every request says which one instead of crashing.
let app;
try {
  ({ default: app } = await import("../src/app.js"));
} catch (error) {
  console.error("Berry could not start:", error);
  const message = error.constructor.name === "SetupError" ? error.message : "The server could not start. See its log.";
  app = (_req, res) => {
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message } }));
  };
}
export default app;
