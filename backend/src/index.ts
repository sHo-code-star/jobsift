import connnectMongo from "./config/dbConfig";
import Job from "./models/job.model";
import Session from "./models/session.model";
import { flushApplicationUpdates } from "./services/applicationUpdates";
import { io, server } from "./app";
import { ensureDefaultTaxonomy } from "./services/jobTaxonomy";
import { syncVerifiedBadges } from "./services/identityDocuments";
import { syncReplyPermissions } from "./services/chatRules";
import { sendDeadlineReminders } from "./services/deadlineReminders";
import { DIGEST_HOUR_DHAKA, dhakaHour, sendJobAlertDigests } from "./services/jobAlerts";

const port = process.env.PORT || 3001;
const mongoUri = process.env.MONGO_URI!;

const startServer = async () => {
    try {
        await connnectMongo(mongoUri);
        console.log("✅ MongoDB connected");
        await Session.syncIndexes();
        console.log("✅ Session indexes synced");

        await Job.init();
        // Badge rules: recruiters need an approved trade licence; fill in older accounts.
        try {
            await syncVerifiedBadges();
        } catch (badgeError) {
            console.error("Could not update verified badges:", badgeError);
        }
        try {
            await syncReplyPermissions();
        } catch (replyError) {
            console.error("Could not update chat reply permissions:", replyError);
        }
        // Make sure recruiters can pick skills and categories for every kind of job.
        try {
            const added = await ensureDefaultTaxonomy();
            if (added.skills || added.categories) console.log(`✅ Added ${added.skills} skills and ${added.categories} job categories`);
        } catch (taxonomyError) {
            console.error("Could not add default skills/categories:", taxonomyError);
        }
        setInterval(() => void flushApplicationUpdates(io), 15000).unref();
        void flushApplicationUpdates(io);
        // Deadline reminders for saved jobs: checked every hour.
        const remind = () => void sendDeadlineReminders().catch((reminderError) => console.error("Deadline reminders failed:", reminderError));
        setInterval(remind, 60 * 60 * 1000).unref();
        remind();
        // Job-alert digest e-mails: checked hourly, sent once a day at 9am Bangladesh time.
        const digest = () => {
            if (dhakaHour() !== DIGEST_HOUR_DHAKA) return;
            void sendJobAlertDigests().catch((digestError) => console.error("Job alert digests failed:", digestError));
        };
        setInterval(digest, 60 * 60 * 1000).unref();
        digest();

        server.listen(port, () => {
            console.log(`🚀 Server running on port ${port}`);
        });
    } catch (err) {
        console.error("❌ Failed to start server:", err);
        process.exit(1);
    }
};

startServer();