import { RequestHandler } from "express";
import authenticate from "./authentication.middleware";
import setAuthorization from "./setAuthorization.middleware";

const optionalAuthentication: RequestHandler = (req, res, next) => {
    res.vary("Cookie");
    res.set("Cache-Control", "private, no-store");
    if (!req.cookies?.accessToken && !req.cookies?.refreshToken) return next();
    return setAuthorization(req, res, (error) => {
        if (error) return next();
        return authenticate(req, res, () => next());
    });
};

export default optionalAuthentication;