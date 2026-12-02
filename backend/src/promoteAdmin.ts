import "dotenv/config";
import mongoose from "mongoose";
import User from "./models/user.model";

async function promoteAdmin() {
    const email = process.argv[2]?.trim();
    if (!process.env.MONGO_URI || !email) throw new Error("Usage: npm run admin:promote -- verified-account@example.com");
    try {
        await mongoose.connect(process.env.MONGO_URI, { dbName: "jobsift" });
        const result = await User.updateOne(
            { email, isVerified: true, isBlocked: { $ne: true }, isDeleted: { $ne: true } },
            { $set: { role: "admin" } },
        );
        if (!result.matchedCount) throw new Error("No active, verified account found for this email");
        console.log("Admin access enabled.");
    } finally {
        await mongoose.disconnect();
    }
}

promoteAdmin().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});