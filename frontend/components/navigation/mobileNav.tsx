"use client";

import { navbarItems } from "@/constants/navbar";

import { MenuIcon, X } from "lucide-react";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import GoProButton from "../premium/goProButton";
import LoginInButton from "../common/loginInButton";
import { useAuthStore } from "@/state/store";
import { Button } from "../ui/button";
import {
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "../ui/drawer";
import {
    NavigationMenu,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
} from "../ui/navigation-menu";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const MobileNav = () => {
    const mounted = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
    return <div className="lg:hidden">
        {mounted ? <Drawer direction="left">
            <DrawerTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Open navigation menu"
                    className="size-10 rounded-xl border-slate-200 bg-white text-slate-700 shadow-none hover:border-violet-200 hover:text-violet-800">
                    <MenuIcon className="size-5" />
                </Button>
            </DrawerTrigger>
            <MobileNavContent />
        </Drawer> : <div aria-hidden="true" className="size-10" />}
    </div>;
};

function MobileNavContent() {
    const isRecruiter = useAuthStore((state) => state.user?.role === "recruiter");
    return (
        <DrawerContent>
            <DrawerHeader>
                <DrawerTitle>JobSift</DrawerTitle>
                <DrawerDescription className="sr-only">Site navigation</DrawerDescription>
            </DrawerHeader>
            <div className=" p-4 w-full ">
                <NavigationMenu orientation="vertical" className="w-full">
                    <NavigationMenuList className="flex-col items-start ">
                        {navbarItems?.map((item) => (
                            <NavigationMenuItem key={item.id}>
                                <NavigationMenuLink asChild>
                                    <Link href={item.href}>{item.name}</Link>
                                </NavigationMenuLink>

                                {item.dropdownItems && (
                                    <ul className=" p-2 pl-4">
                                        {item.dropdownItems?.filter((dropdownItem) => isRecruiter || !dropdownItem.recruiterOnly).map(
                                            (dropdownItem) => (
                                                <NavigationMenuLink
                                                    key={dropdownItem.id}
                                                    asChild
                                                >
                                                    <Link
                                                        href={dropdownItem.href}
                                                    >
                                                        {dropdownItem.name}
                                                    </Link>
                                                </NavigationMenuLink>
                                            )
                                        )}
                                    </ul>
                                )}
                            </NavigationMenuItem>
                        ))}

                        <NavigationMenuItem>
                            <Button asChild variant="outline">
                                <Link href="/build-resume">Build a Resume</Link>
                            </Button>
                        </NavigationMenuItem>
                        <NavigationMenuItem>
                            <Button asChild variant="outline">
                                <Link href="/learning">Learning materials</Link>
                            </Button>
                        </NavigationMenuItem>
                        <NavigationMenuItem className="w-full">
                            <GoProButton inDrawer />
                        </NavigationMenuItem>
                        <NavigationMenuItem className="mt-2 w-full">
                            <LoginInButton inDrawer />
                        </NavigationMenuItem>
                    </NavigationMenuList>
                </NavigationMenu>
                <DrawerFooter>
                    <DrawerClose asChild className="absolute top-4 right-4">
                        <Button variant="outline" aria-label="Close navigation menu">
                            <X />
                        </Button>
                    </DrawerClose>
                </DrawerFooter>
            </div>
        </DrawerContent>
    );
}

export default MobileNav;