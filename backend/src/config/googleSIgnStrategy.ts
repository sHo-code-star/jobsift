import passport from "passport";
import { sendWelcomeEmail } from "../services/accountEmails";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import User from "../models/user.model";
import {
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URL,
} from "./env";

passport.use(
    new GoogleStrategy(
        {
            clientID: GOOGLE_CLIENT_ID!,
            clientSecret: GOOGLE_CLIENT_SECRET!,
            callbackURL: GOOGLE_REDIRECT_URL,
            passReqToCallback: true,
        },
        async function (req, accessToken, refreshToken, profile, done) {
            try {
                const params = new URLSearchParams(req.query.state?.toString());
                const mode = params.get("mode");
                const email = profile.emails?.find((entry) => entry.verified === true)?.value;
                if (!email) return done(null, false, { message: "Verify your Google email before signing in." });
                if (mode !== "register" && mode !== "login") {
                    return done(null, false, { message: "Invalid sign-in mode." });
                }

                const existingUser = await User.findOne({ email });
                if (existingUser) return done(null, existingUser);
                if (params.get("role") === "recruiter") {
                    return done(null, false, { message: "Use the registration form to enter your company details." });
                }

                const newUser = await User.create({
                    name: profile.displayName,
                    email,
                    role: "candidate",
                    profilePicture: profile.photos?.[0]?.value,
                    isVerified: true,
                    isAvailableForHire: true,
                    isOAuthUser: true,
                });
                sendWelcomeEmail({ email: newUser.email, name: newUser.name, role: newUser.role });
                return done(null, newUser);
            } catch (err) {
                return done(err as Error);
            }
        }
    )
);