import { API_BASE_URL } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuthStore } from "@/state/store";

type LogoutType = {
    redirect: string;
};

const useLogout = ({ redirect = "login" }: LogoutType) => {
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>("");
    const router = useRouter();
    const setAuth = useAuthStore((state) => state.setAuth);

    const handleLogout = async () => {
        setLoading(true);
        try {
            setError("");

            const res = await fetch(
                `${API_BASE_URL}/auth/logout`,
                {
                    method: "GET",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json",
                    },
                }
            );

            if (!res.ok) {
                setError("logout failed");
                router.push(`/${redirect}`);
                return;
            }

            setAuth(undefined);
            // Full navigation that replaces this history entry: drops Next's cached
            // pages so protected screens (e.g. /admin) can't be shown again via Back.
            window.location.replace(`/${redirect}`);
        } catch (err) {
            setError("Somthing went wrong");
        } finally {
            setLoading(false);
        }
    };

    return {
        handleLogout,
        loading,
        error,
    };
};

export default useLogout;
