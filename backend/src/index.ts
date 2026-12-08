import connnectMongo from "./config/dbConfig";
import Job from "./models/job.model";
import Session from "./models/session.model";
import { flushApplicationUpdates } from "./services/applicationUpdates";
import { io, server } from "./app";

const port = process.env.PORT || 3001;
const mongoUri = process.env.MONGO_URI!;

const startServer = async () => {
    try {
        await connnectMongo(mongoUri);
        console.log("✅ MongoDB connected");
        await Session.syncIndexes();
        console.log("✅ Session indexes synced");

        await Job.init();
        setInterval(() => void flushApplicationUpdates(io), 15000).unref();
        void flushApplicationUpdates(io);

        server.listen(port, () => {
            console.log(`🚀 Server running on port ${port}`);
        });
    } catch (err) {
        console.error("❌ Failed to start server:", err);
        process.exit(1);
    }
};

startServer();