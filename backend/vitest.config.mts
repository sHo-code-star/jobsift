import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["tests/**/*.test.ts"],
        setupFiles: ["tests/setup.ts"],
        environment: "node",
        // Every file shares one in-memory MongoDB, so run them one at a time.
        fileParallelism: false,
        testTimeout: 30000,
        // The first run downloads a MongoDB binary.
        hookTimeout: 300000,
    },
});