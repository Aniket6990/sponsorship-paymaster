import { loadConfig } from "./config";
import { RpcHandler } from "./rpc/rpcHandler";
import { Server } from "./server";

/**
 * Main entry point for the paymaster application
 * Similar to Alto's initialization flow
 */
async function main() {
  try {
    console.log("=".repeat(60));
    console.log("ERC-4337 Paymaster - Starting...");
    console.log("=".repeat(60));

    // Load configuration
    console.log("[Init] Loading configuration...");
    const configPath = "./config.json";
    const config = await loadConfig(configPath);
    console.log("[Init] Configuration loaded successfully");

    // Initialize RPC Handler
    console.log("[Init] Initializing RPC handler...");
    const rpcHandler = new RpcHandler(config);
    console.log("[Init] RPC handler initialized");

    // Create and start server
    console.log("[Init] Creating server instance...");
    const server = new Server({
      config,
      rpcEndpoint: rpcHandler,
    });

    console.log("[Init] Starting server...");
    server.start();

    console.log("=".repeat(60));
    console.log("ERC-4337 Paymaster - Ready to accept requests!");
    console.log("=".repeat(60));

    // Handle graceful shutdown
    process.on("SIGINT", async () => {
      console.log("\n[Shutdown] Received SIGINT, shutting down gracefully...");
      console.log("[Shutdown] Server stopped. Goodbye!");
      process.exit(0);
    });

    process.on("SIGTERM", async () => {
      console.log("\n[Shutdown] Received SIGTERM, shutting down gracefully...");
      console.log("[Shutdown] Server stopped. Goodbye!");
      process.exit(0);
    });
  } catch (error) {
    console.error("[Fatal] Failed to start application:", error);
    process.exit(1);
  }
}

// Start the application
main();
