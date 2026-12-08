// Item 21: pages never go below 1, whatever the URL asks for.
import { describe, expect, it } from "vitest";
import { getPagination } from "../src/utils/pagination";
import { app, createAccount, createPublishedJob, request } from "./helpers";

describe("getPagination", () => {
    it.each([
        [{}, { page: 1, limit: 10, skip: 0 }],
        [{ page: "3" }, { page: 3, limit: 10, skip: 20 }],
        [{ page: "0" }, { page: 1, limit: 10, skip: 0 }],
        [{ page: "-5" }, { page: 1, limit: 10, skip: 0 }],
        [{ page: "abc" }, { page: 1, limit: 10, skip: 0 }],
        [{ page: "2", limit: "-1" }, { page: 2, limit: 1, skip: 1 }],
        [{ limit: "5000" }, { page: 1, limit: 100, skip: 0 }],
    ])("%j gives %j", (query, expected) => {
        expect(getPagination(query)).toEqual(expected);
    });
});

describe("Job list paging", () => {
    it.each(["0", "-1", "-100", "abc"])("page=%s returns page 1 instead of failing", async (page) => {
        const recruiter = await createAccount("recruiter");
        await createPublishedJob(recruiter);

        const res = await request(app).get(`/job/get-all-jobs?page=${page}&limit=-3`);
        expect(res.status).toBe(200);
        expect(res.body.pagination.page).toBe(1);
        expect(res.body.data).toHaveLength(1);
    });
});