import { Server } from "./server";

/**
 * Main entry point for the paymaster application
 */
async function main() {
  try {
    console.log("=".repeat(60));
    console.log("ERC-4337 Paymaster - Starting...");
    console.log("=".repeat(60));

    console.log("[Init] Creating server instance...");
    const server = new Server();

    console.log("[Init] Starting server...");
    server.start();

    console.log("=".repeat(60));
    console.log("ERC-4337 Paymaster - Ready to accept requests!");
    console.log("=".repeat(60));
  } catch (error) {
    console.error("[Fatal] Failed to start application:", error);
    process.exit(1);
  }
}

// Start the application
main();
