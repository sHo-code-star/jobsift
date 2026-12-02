import customError from "./customError";

type AccountState = { isBlocked?: boolean; isDeleted?: boolean; isVerified?: boolean };

export function requireActiveAccount(account: AccountState | null | undefined): asserts account is AccountState {
    if (!account) throw customError(401, "Account not found. Please sign in again.");
    if (account.isDeleted) throw customError(403, "This account has been deleted.");
    if (account.isBlocked) throw customError(403, "This account has been blocked.");
    if (!account.isVerified) throw customError(403, "Verify your email before signing in.");
}