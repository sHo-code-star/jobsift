import redis from "../libs/redis";
import customError from "./customError";

const limitMessage =
    "You have reached the maximum number of Reset requests. Please try after 1 hour.";

// Throws a 429 (stopping the request) after 3 reset emails in an hour.
export const trackResetEmail = async (email: string) => {
    if (await redis.get(`reset_lock:${email}`)) throw customError(429, limitMessage);

    const resetRequest = parseInt((await redis.get(`reset_requests:${email}`)) || "0");
    if (resetRequest >= 3) {
        await redis.set(`reset_lock:${email}`, "true", "EX", 3600);
        throw customError(429, limitMessage);
    }

    await redis.set(`reset_requests:${email}`, resetRequest + 1, "EX", 3600);
};