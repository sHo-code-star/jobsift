import { NextFunction, Request, Response } from "express";
import multer from "multer";
import cloudinary from "../config/cloudinary";
import customError from "../utils/customError";

export const MAX_CHAT_FILE_SIZE = 10 * 1024 * 1024;

/** Files people usually swap while hiring: CVs, certificates, portfolios, offer letters. */
const allowed: Record<string, string> = {
    "application/pdf": "pdf",
    "application/msword": "doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/vnd.ms-excel": "xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    "application/vnd.ms-powerpoint": "ppt",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
    "text/plain": "txt",
    "text/csv": "csv",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/zip": "zip",
    "application/x-zip-compressed": "zip",
};
const allowedExtensions = new Set(Object.values(allowed));

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_CHAT_FILE_SIZE, files: 1 },
    fileFilter: (_req, file, callback) => {
        const extension = file.originalname.split(".").pop()?.toLowerCase() ?? "";
        if (!allowed[file.mimetype] && !allowedExtensions.has(extension)) {
            callback(customError(400, "Send a PDF, Word, Excel, PowerPoint, text, image or ZIP file"));
            return;
        }
        callback(null, true);
    },
}).single("file");

export function chatFileUpload(req: Request, res: Response, next: NextFunction) {
    upload(req, res, (error: unknown) => {
        if (error instanceof multer.MulterError) {
            return next(customError(400, error.code === "LIMIT_FILE_SIZE" ? "Files must be 10 MB or smaller" : "Attach one file at a time"));
        }
        next(error as Error | undefined);
    });
}

export type ChatAttachment = {
    publicId: string;
    resourceType: string;
    format?: string;
    name: string;
    size: number;
    mimeType: string;
};

/** Stores the file privately; it can only be opened through a short-lived signed link. */
export function storeChatFile(file: Express.Multer.File, conversationId: string) {
    const isImage = file.mimetype.startsWith("image/");
    const safeName = file.originalname.replace(/[^\w.\- ()]+/g, "_").slice(0, 200) || "file";
    return new Promise<ChatAttachment>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                type: "private",
                // Images keep their format; documents are stored as-is ("raw").
                resource_type: isImage ? "image" : "raw",
                folder: `jobsift/chat/${conversationId}`,
                use_filename: true,
                unique_filename: true,
                filename_override: safeName,
            },
            (error, result) => {
                if (error || !result) return reject(error ?? new Error("Upload failed"));
                resolve({
                    publicId: result.public_id,
                    resourceType: result.resource_type,
                    format: result.format,
                    name: safeName,
                    size: file.size,
                    mimeType: file.mimetype,
                });
            }
        );
        stream.end(file.buffer);
    });
}

/** A download link that stops working after 10 minutes. */
export function signedChatFileUrl(attachment: ChatAttachment) {
    const isImage = attachment.resourceType === "image";
    return cloudinary.utils.private_download_url(attachment.publicId, isImage ? attachment.format ?? "" : "", {
        resource_type: attachment.resourceType,
        type: "private",
        expires_at: Math.floor(Date.now() / 1000) + 10 * 60,
        attachment: !isImage && attachment.mimeType !== "application/pdf",
    });
}
