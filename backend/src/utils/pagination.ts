// Reads ?page and ?limit safely: page is never below 1 and limit stays between
// 1 and 100, so a bad value (0, -1, "abc") can't make a negative skip.
export function getPagination(
    query: { page?: unknown; limit?: unknown },
    defaultLimit = 10
) {
    const whole = (value: unknown) => Number.parseInt(String(value ?? ""), 10);
    const page = Math.max(1, whole(query.page) || 1);
    const limit = Math.min(100, Math.max(1, whole(query.limit) || defaultLimit));
    return { page, limit, skip: (page - 1) * limit };
}