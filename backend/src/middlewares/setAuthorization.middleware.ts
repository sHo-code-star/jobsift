import dotenv from "dotenv";
import { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import User from "../models/user.model"; // 👈 make sure this path is correct
import Session from "../models/session.model";
import customError from "../utils/customError";
import { requireActiveAccount } from "../utils/accountAccess";
import generateTokens from "../utils/generateTokens";
import isTokenExpires from "../utils/isTokenExpires";
import setTokenCookies from "../utils/setTokenCookies";

dotenv.config();

const setAuthorization: RequestHandler = async (req, res, next) => {
    try {
        const { accessToken, refreshToken } = req.cookies;

        if (!process.env.JWT_SECRET) {
            next(customError(500, "JWT secret not defined"));
            return;
        }

        if (accessToken && !isTokenExpires(accessToken)) {
            try {
                req.headers.authorization = `Bearer ${accessToken}`;
                return next();
            } catch (err) {
                console.warn("Invalid access token:", err);
            }
        }

        if (refreshToken) {
            try {
                const decoded: any = jwt.verify(
                    refreshToken,
                    process.env.JWT_SECRET
                );
                const user = await User.findById(decoded.id);
                requireActiveAccount(user);
                const activeSession = await Session.findOne({
                    user: decoded.id,
                    token: refreshToken,
                    isValid: true,
                    expiresAt: { $gt: new Date() },
                });
                if (!activeSession) return next(customError(401, "Session expired. Please log in again."));

                const {
                    accessToken: newAccessToken,
                    refreshToken: newRefreshToken,
                } = await generateTokens(user, req);

                setTokenCookies(res, newAccessToken, newRefreshToken);
                req.headers.authorization = `Bearer ${newAccessToken}`;
                return next();
            } catch (err) {
                if ((err as { statusCode?: number }).statusCode) return next(err);
                console.warn("Refresh token failed:", err);
            }
        }

        return next(customError(401, "Authentication required"));
    } catch (error) {
        next(error);
    }
};

export default setAuthorization;