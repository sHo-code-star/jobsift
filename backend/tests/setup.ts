// Runs before every test file: test secrets, an in-memory MongoDB, and fakes for
// Redis and email so no test touches real services.
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, vi } from "vitest";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret";
process.env.GOOGLE_CLIENT_ID = "test-google-client";
process.env.GOOGLE_CLIENT_SECRET = "test-google-secret";
process.env.REDIS_CONNECTION_URI = "redis://fake";
process.env.FRONTEND_URL = "http://localhost:3000";
process.env.SMTP_SENDER = "jobsift-test@example.com";

vi.mock("../src/libs/redis", async () => {
    const { default: RedisMock } = await import("ioredis-mock");
    return { default: new RedisMock() };
});

vi.mock("../src/libs/transporter", () => ({
    default: { sendMail: vi.fn(async () => ({ messageId: "test" })) },
}));

// pdf-parse runs a debug self-test when loaded outside plain require(); resume
// parsing is not under test here.
vi.mock("pdf-parse", () => ({ default: vi.fn(async () => ({ text: "" })) }));

let mongo: MongoMemoryServer;

beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri(), { dbName: "jobsift-test" });
});

beforeEach(async () => {
    const { default: redis } = await import("../src/libs/redis");
    await redis.flushall();
    const { default: transporter } = await import("../src/libs/transporter");
    vi.mocked(transporter.sendMail).mockClear();
    await Promise.all(
        Object.values(mongoose.connection.collections).map((c) => c.deleteMany({}))
    );
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
});