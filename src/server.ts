import { Hono } from "hono";
import type { Context } from "hono";
import { cors } from "hono/cors";

export class Server {
  private readonly app: Hono;
  private readonly port: number;

  constructor({
    port = Number(process.env.PORT ?? 8080),
  }: { port?: number } = {}) {
    this.port = port;
    this.app = new Hono();
    this.app.use("/*", cors());

    this.app.get("/health", this.healthCheck.bind(this));
  }

  /**
   * Start the server
   */
  public start(): void {
    console.log(`[Server] Starting server on port ${this.port}...`);

    Bun.serve({
      port: this.port,
      fetch: this.app.fetch,
    });

    console.log(`[Server] Server running at http://localhost:${this.port}`);
  }

  public async healthCheck(c: Context): Promise<Response> {
    return c.text("OK", 200);
  }
}
