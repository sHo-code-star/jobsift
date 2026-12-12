import { cookies, headers } from "next/headers";
import { getBackendUrl } from "@/lib/backend";
import { visitorIp } from "@/lib/visitorIp";

export const fetcherSever = async (uri: string) => {
    const cookieStore = await cookies();
    const ip = visitorIp(await headers());
    try {
        const dataPromise = await fetch(
            getBackendUrl(uri),
            {
                method: "GET",
                cache: "no-store",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    Cookie: cookieStore.toString(),
                    ...(ip ? { "x-jobsift-visitor-ip": ip } : {}),
                },
            }
        );

        const data = await dataPromise.json();

        return Promise.resolve(data);
    } catch (err) {
        console.log(err);
    }
};
