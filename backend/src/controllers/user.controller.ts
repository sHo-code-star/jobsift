import { hasDocumentFiles, storeIdentityDocuments } from "../services/identityDocuments";
import bcrypt from "bcrypt";
import { error } from "console";
import { NextFunction, Request, RequestHandler, Response } from "express";
import { Types } from "mongoose";
import passport from "passport";
import { FRONTEND_URL } from "../config/env";
import redis from "../libs/redis";
import Company from "../models/company.model";
import Session from "../models/session.model";
import User from "../models/user.model";
import EmailTemplates from "../services/email-template";
import customError from "../utils/customError";
import { sendWelcomeEmail } from "../services/accountEmails";
import { toWebUrl } from "../utils/webUrl";
import { requireActiveAccount } from "../utils/accountAccess";
import generateTokens from "../utils/generateTokens";
import {
    checkOtpRestrictions,
    sendOtp,
    trackOtpRequest,
    verifyOtp,
} from "../utils/otpHelper";
import { trackResetEmail } from "../utils/resetPasswordHelper";
import setTokenCookies from "../utils/setTokenCookies";
export const createUser = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { role, name, email, password } = req.body;
        // Multipart sign-ups (with documents) send the company as a JSON string.
        let companyDetails = req.body.company;
        if (typeof companyDetails === "string") {
            try {
                companyDetails = JSON.parse(companyDetails);
            } catch {
                companyDetails = undefined;
            }
        }

        // Validate the input
        if (!role || !name || !email || !password) {
            next(customError(400, "All fields are required"));
            return;
        }
        if (role !== "candidate" && role !== "recruiter") {
            next(customError(400, "Please select a valid account type"));
            return;
        }

        // Check if the user already exists before creating or reusing a company.
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            next(customError(400, "User already exists"));
            return;
        }

        let companyId: Types.ObjectId | undefined;
        if (role === "recruiter") {
            const companyName = typeof companyDetails?.name === "string"
                ? companyDetails.name.trim()
                : "";
            if (!companyName) {
                next(customError(400, "Company name is required for recruiter accounts"));
                return;
            }

            const rawWebsite = typeof companyDetails.website === "string"
                ? companyDetails.website.trim()
                : "";
            const website = rawWebsite ? toWebUrl(rawWebsite) : "";
            if (rawWebsite && !website) {
                next(customError(400, "Please provide a valid company website, like example.com"));
                return;
            }

            const escapedCompanyName = companyName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            let company = await Company.findOne({
                name: { $regex: `^${escapedCompanyName}$`, $options: "i" },
            });
            if (!company) {
                company = await Company.create({
                    name: companyName,
                    website: website || undefined,
                    industry: typeof companyDetails.industry === "string" ? companyDetails.industry.trim() : undefined,
                    location: typeof companyDetails.location === "string" ? companyDetails.location.trim() : undefined,
                });
            }
            companyId = company._id;
        }

        // Legal documents uploaded with the sign-up go straight to admin review.
        const documents = hasDocumentFiles(req) ? await storeIdentityDocuments(req, role) : undefined;

        await sendOtp(email);
        // Create a new user
        const newUser = new User({
            ...(documents ? {
                identityVerification: { status: "pending", documents, submittedAt: new Date() },
                hasTradeLicence: documents.some((document) => document.kind === "trade-licence"),
            } : {}),
            name,
            email,
            password,
            role,
            ...(companyId ? { company: companyId } : {}),
            isAvailableForHire: role === "candidate" ? true : false,
        });
        await newUser.save();

        res.status(201).json({
            success: true,
            message: "User created successfully",
            data: newUser,
        });
    } catch (error) {
        next(error);
    }
};

export const loginUser = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { email, password } = req.body;

        // Validate the input
        if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
            next(customError(400, "All fields are required"));
            return;
        }

        // Check if the user exists
        const user = await User.findOne({ email }).select("+password");
        if (!user?.password || user.isOAuthUser) {
            next(customError(401, "Invalid credentials"));
            return;
        }

        // Check if the password is correct
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            next(customError(401, "Invalid credentials"));
            return;
        }

        requireActiveAccount(user);

        // Generate tokens
        const { accessToken, refreshToken } = await generateTokens(user, req);

        // Set the refresh token in a cookie
        setTokenCookies(res, accessToken, refreshToken);

        res.status(200).json({
            success: true,
            message: "User logged in successfully",
            data: user,
        });
    } catch (error) {
        next(error);
    }
};

export const verifyUser = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { email, otp } = req.body;

        // Validate the input
        if (!email || !otp) {
            next(customError(400, "All fields are required"));
            return;
        }

        // Check if the user exists
        const user = await User.findOne({ email }).select("-password");
        if (!user) {
            next(customError(400, "Invalid credentials"));
            return;
        }

        // Verify the OTP
        await verifyOtp(email, otp);
        const firstVerification = !user.isVerified;
        user.isVerified = true;
        await user.save();
        if (firstVerification) sendWelcomeEmail({ email: user.email, name: user.name, role: user.role });

        res.status(200).json({
            success: true,
            message: "User verified successfully",
            data: user,
        });
    } catch (error) {
        next(error);
    }
};

export const getProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const userId = req.params.id;
        const authUser = req.user as { _id?: { toString: () => string } };
        // console.log("auth User", authUser?._id.toString());

        // Validate the input
        if (!userId) {
            next(customError(400, "User ID is required"));
            return;
        }

        if (userId !== authUser?._id?.toString()) {
            next(customError(400, "Your are not valid user"));
            return;
        }
        // Check if the user exists
        const user = await User.findById(userId).select("-password");
        if (!user) {
            next(customError(400, "User not found"));
            return;
        }

        res.status(200).json({
            success: true,
            message: "User profile fetched successfully",
            data: user,
        });
    } catch (error) {
        next(error);
    }
};

export const resendOtp = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { email } = req.body;

        if (!email) {
            next(customError(405, "Email is required"));
            return;
        }

        const user = await User.findOne({ email }).select("-password");

        if (!user) {
            next(customError(404, "User Not Found!"));
            return;
        }

        await checkOtpRestrictions(email);
        await trackOtpRequest(email);
        await sendOtp(email);

        res.status(200).json({
            success: true,
            message: "An Otp sent to your provided Email Account",
            data: null,
        });
    } catch (err) {
        next(err);
    }
};

export const googleMainController = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const { mode, role } = req.query;

    if (!mode || (mode !== "login" && mode !== "register")) {
        res.status(400).json({ error: "Invalid or missing 'mode'" });
        return;
    }

    const params = new URLSearchParams();
    params.set("mode", mode as string);
    if (role) params.set("role", role as string);

    const state = params.toString();

    passport.authenticate("google", {
        session: false,
        scope: ["profile", "email"],
        state,
    })(req, res, next);
};

export const forgotPassword = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { email } = req.body;

        if (!email) {
            next(customError(400, "Please provide a valid email"));
            return;
        }

        const user = await User.findOne({ email });

        if (!user) {
            next(customError(404, "User not found with that email!"));
            return;
        }
        await trackResetEmail(email);
        const hexValue = crypto.randomUUID();

        await redis.set(`reset-password${email}`, hexValue, "EX", 300);

        const emailTemplate = new EmailTemplates("password-reset");

        await emailTemplate
            .setOtp(
                `${FRONTEND_URL}/reset-password?email=${email}&resetId=${hexValue}`
            )
            .sendEmail(email);

        res.status(200).json({
            success: true,
            message: "An email sent to you Email with reset link",
            data: null,
        });
    } catch (err) {
        next(err);
    }
};

export const resetPassword = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { email, resetId, password, confirmPassword } = req.body;

        if (!email || !resetId || !password || !confirmPassword) {
            next(customError(400, "Parameter Missing"));
            return;
        }
        if (password !== confirmPassword) {
            next(
                customError(204, "Password and confirm password do not match")
            );
        }

        const storedResetId = await redis.get(`reset-password${email}`);

        if (storedResetId !== resetId) {
            next(customError(400, "Invalid Or expired Link"));
            return;
        }

        let user = await User.findOne({ email });
        if (!user) {
            next(customError(404, "Invalid or Expired Link"));
            return;
        }

        user.password = password;
        user.save();

        res.status(200).json({
            success: true,
            message: "Password reset successfull",
            data: null,
        });
    } catch (err) {
        next(error);
    }
};

export const checkAuth = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user;

        if (!user) {
            next(
                customError(
                    404,
                    "User not found or invalid token or expired token"
                )
            );
            return;
        }

        res.status(200).json({
            success: true,
            message: "User Is Valid",
            data: user,
        });
    } catch (err) {
        next(err);
    }
};

export const logoutUser = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user;

        if (!user) {
            next(customError(404, "User not found"));
            return;
        }

        const userId = (user as unknown as { _id: Types.ObjectId })._id;
        await Session.updateMany({ user: userId }, { $set: { isValid: false } });
        const io = (req as Request & { io?: { in: (room: string) => { disconnectSockets: (close?: boolean) => void } } }).io;
        io?.in(String(userId)).disconnectSockets(true);

        res.clearCookie("refreshToken");

        res.clearCookie("accessToken");

        res.status(200).json({
            success: true,
            message: "User logged out successfully",
            data: null,
        });
    } catch (error) {
        next(error);
    }
};

export const changePassword = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user as { email?: string };
        const { oldPassword, newPassword } = req.body;

        if (!user || !user.email) {
            next(customError(404, "User not found"));
            return;
        }
        if (!oldPassword || !newPassword) {
            next(customError(301, "Old password and new password is required"));
            return;
        }

        const newUser = await User.findOne({ email: user.email }).select("+password");

        if (!newUser?.password || newUser.isOAuthUser) {
            next(customError(400, "Password change is unavailable for this account"));
            return;
        }

        const comparePassword = await bcrypt.compare(
            oldPassword,
            newUser.password
        );

        if (!comparePassword) {
            next(customError(301, "Invalid credentials"));
            return;
        }

        newUser.password = newPassword;
        await newUser.save();

        const { accessToken, refreshToken } = await generateTokens(
            newUser,
            req
        );

        // Set the refresh token in a cookie
        setTokenCookies(res, accessToken, refreshToken);

        res.status(200).json({
            success: true,
            message: "Password Changed Successfully",
            data: newUser,
        });
    } catch (err) {
        next(err);
    }
};

export const updateSocialLinks = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = req.user as { _id?: string };
        const { socialLinks } = req.body;

        if (!user || !user._id) {
            next(customError(404, "User not found"));
            return;
        }

        if (!Array.isArray(socialLinks)) {
            next(customError(400, "Invalid social links data"));
            return;
        }
        // Accept links typed without https:// (e.g. linkedin.com/in/name).
        const cleanLinks = [];
        for (const link of socialLinks as { platform?: unknown; url?: unknown }[]) {
            if (!link || typeof link.url !== "string" || !link.url.trim()) continue;
            const url = toWebUrl(link.url);
            if (!url) {
                next(customError(400, `"${String(link.url).slice(0, 80)}" isn't a valid link`));
                return;
            }
            cleanLinks.push({ platform: link.platform, url });
        }

        const updatedUser = await User.findByIdAndUpdate(
            user._id,
            {
                socialLinks: cleanLinks,
            },
            { new: true, runValidators: true }
        ).select("-password");

        if (!updatedUser) {
            next(customError(404, "User not found"));
            return;
        }

        res.status(200).json({
            success: true,
            message: "Social links updated successfully",
            data: updatedUser,
        });
    } catch (error) {
        next(error);
    }
};

export const updateProfile: RequestHandler = async (req, res, next) => {
    try {
        const user = req.user as { _id?: string };
        if (!user || !user._id) {
            return next(customError(404, "User not found"));
        }

        const editableFields = [
            "name", "phone", "location", "experience", "skills", "bio", "educations",
            "resume", "about", "profilePicture", "isAvailableForHire", "jobPreferences",
        ];
        const updates = Object.fromEntries(editableFields
            .filter((field) => Object.prototype.hasOwnProperty.call(req.body ?? {}, field))
            .map((field) => [field, req.body[field]]));

        // Find and update the user
        const updatedUser = await User.findByIdAndUpdate(
            user._id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select("-password");

        if (!updatedUser) {
            return next(customError(404, "User not found"));
        }

        res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            user: updatedUser,
        });
    } catch (err) {
        next(err);
    }
};