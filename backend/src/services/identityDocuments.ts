import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { Types } from "mongoose";
import cloudinary from "../config/cloudinary";
import User from "../models/user.model";
import customError from "../utils/customError";

/** Kinds of photo ID a person can upload. */
export const idDocumentKinds = ["nid", "passport", "driving-licence"] as const;
export type IdDocumentKind = (typeof idDocumentKinds)[number];
export type DocumentKind = IdDocumentKind | "trade-licence";

export const documentLabels: Record<DocumentKind, string> = {
    nid: "National ID card",
    passport: "Passport",
    "driving-licence": "Driving licence",
    "trade-licence": "Trade licence",
};

export type StoredDocument = {
    kind: DocumentKind;
    publicId: string;
    resourceType: string;
    format?: string;
    originalName?: string;
    uploadedAt: Date;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/** Accepts the photo ID and, for recruiters, the trade licence. */
export const documentUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE, files: 2 },
    fileFilter: (_req, file, callback) => {
        if (!allowedTypes.includes(file.mimetype)) {
            callback(customError(400, "Documents must be a JPG, PNG, WebP or PDF file"));
            return;
        }
        callback(null, true);
    },
}).fields([
    { name: "identityDocument", maxCount: 1 },
    { name: "tradeLicence", maxCount: 1 },
]);

/** Runs the upload middleware only for multipart requests, so JSON requests keep working. */
export function optionalDocumentUpload(req: Request, res: Response, next: NextFunction) {
    if (!req.is("multipart/form-data")) return next();
    documentUpload(req, res, (error: unknown) => {
        if (error instanceof multer.MulterError) {
            return next(customError(400, error.code === "LIMIT_FILE_SIZE"
                ? "Each document must be 5 MB or smaller"
                : "Upload one photo ID and, for recruiters, one trade licence"));
        }
        next(error as Error | undefined);
    });
}

type UploadedFiles = Partial<Record<"identityDocument" | "tradeLicence", Express.Multer.File[]>>;

export function hasDocumentFiles(req: Request) {
    const files = req.files as UploadedFiles | undefined;
    return Boolean(files?.identityDocument?.length || files?.tradeLicence?.length);
}

// Private Cloudinary assets can only be opened through short-lived signed links.
function uploadPrivate(file: Express.Multer.File) {
    return new Promise<{ public_id: string; resource_type: string; format?: string }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { type: "private", resource_type: "auto", folder: "jobsift/identity" },
            (error, result) => (error || !result ? reject(error ?? new Error("Upload failed")) : resolve(result))
        );
        stream.end(file.buffer);
    });
}

/**
 * Checks the uploaded files for this role and stores them privately.
 * Candidates need one photo ID; recruiters need a photo ID and a trade licence.
 */
export async function storeIdentityDocuments(req: Request, role: string): Promise<StoredDocument[]> {
    const files = (req.files as UploadedFiles | undefined) ?? {};
    const idFile = files.identityDocument?.[0];
    const licenceFile = files.tradeLicence?.[0];
    const idKind = String(req.body?.identityDocumentType ?? "");

    if (!idFile || !idDocumentKinds.includes(idKind as IdDocumentKind)) {
        throw customError(400, "Upload your NID, passport or driving licence");
    }
    if (role === "recruiter" && !licenceFile) {
        throw customError(400, "Recruiters must also upload the company's trade licence");
    }

    const config = cloudinary.config();
    if (!config.cloud_name || !config.api_key || !config.api_secret) {
        throw customError(503, "Document uploads are not configured. Please contact support.");
    }

    const uploads: [DocumentKind, Express.Multer.File][] = [[idKind as IdDocumentKind, idFile]];
    if (role === "recruiter" && licenceFile) uploads.push(["trade-licence", licenceFile]);

    const stored = await Promise.all(uploads.map(async ([kind, file]) => {
        const result = await uploadPrivate(file);
        return {
            kind,
            publicId: result.public_id,
            resourceType: result.resource_type,
            format: result.format,
            originalName: file.originalname?.slice(0, 120),
            uploadedAt: new Date(),
        };
    }));
    return stored;
}

/** A link to a private document that stops working after 10 minutes. */
export function signedDocumentUrl(document: StoredDocument) {
    return cloudinary.utils.private_download_url(document.publicId, document.format ?? "", {
        resource_type: document.resourceType || "image",
        type: "private",
        expires_at: Math.floor(Date.now() / 1000) + 10 * 60,
    });
}

/** Candidates can apply only after an admin approves their documents. */
export async function hasApprovedDocuments(userId: Types.ObjectId | string) {
    const user = await User.findById(userId).select("+identityVerification isIdentityVerified").lean();
    return user?.identityVerification?.status === "verified" || Boolean(user?.isIdentityVerified);
}

/** Posting jobs needs documents that are under review or approved. */
export async function hasSubmittedDocuments(userId: Types.ObjectId | string) {
    const user = await User.findById(userId).select("+identityVerification").lean();
    const status = user?.identityVerification?.status;
    return status === "pending" || status === "verified";
}
