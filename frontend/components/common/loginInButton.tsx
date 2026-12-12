"use client";
import useLogout from "@/hooks/useLogout";
import { useAuthStore } from "@/state/store";
import { DropdownMenuTrigger } from "@radix-ui/react-dropdown-menu";
import { BadgeCheck, Loader2, LogOut } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Button } from "../ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from "../ui/dropdown-menu";

const LoginInButton = ({ inDrawer = false }: { inDrawer?: boolean }) => {
    const user = useAuthStore((state) => state.user);
    const { handleLogout, loading, error } = useLogout({
        redirect: "login",
    });
    useEffect(() => {
        if (error) {
            toast.error(error);
        }
    }, [error]);
    return user! ? (
        <DropdownMenu>
            <DropdownMenuTrigger>
                <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage src={user?.profilePicture} alt={user?.name} />
                    <AvatarFallback className="rounded-lg">
                        {user?.name?.slice(0, 2)}
                    </AvatarFallback>
                </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
                <DropdownMenuLabel className="flex items-center gap-1.5">
                    My Account
                    {user.isIdentityVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            <BadgeCheck className="h-3 w-3" /> Verified
                        </span>
                    )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuItem asChild>
                        {user.role === "admin"
                            ? <Link href="/admin">Admin dashboard</Link>
                            : <Link href={`/profile/${user._id}`}>Profile</Link>}
                    </DropdownMenuItem>
                    {(user.role === "recruiter" || user.role === "candidate") && (
                        <DropdownMenuItem asChild><Link href="/verify-identity">Identity verification</Link></DropdownMenuItem>
                    )}
                    <DropdownMenuItem disabled={loading} onClick={handleLogout}>
                        {loading ? (
                            <Loader2 className="animate-spin" />
                        ) : (
                            <>
                                {" "}
                                <LogOut />
                                Log out
                            </>
                        )}
                    </DropdownMenuItem>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    ) : (
        <div className={inDrawer ? "flex w-full flex-col gap-2" : "flex items-center gap-2 max-lg:hidden"}>
            <Button variant="outline" asChild className={inDrawer ? "w-full" : undefined}>
                <Link href="/login">Log in</Link>
            </Button>
            <Button asChild className={inDrawer ? "w-full" : undefined}>
                <Link href="/signup">Sign up</Link>
            </Button>
        </div>
    );
};

export default LoginInButton;