/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { API_BASE_URL } from "@/lib/api";
import { useAuthStore } from "@/state/store";
import React, {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";
import { useRouter } from "next/navigation";
import { io, Socket } from "socket.io-client";
import { toast } from "sonner";

export interface Notification {
    _id?: string;
    message: string;
    type?: string;
    isRead: boolean;
    sender?: string | { name?: string; profilePicture?: string } | null;
    createdAt?: string;
    link?: string;
    [key: string]: any;
}

type NotificationListener = (notification: Notification) => void;

interface SocketContextType {
    socket: Socket | null;
    connected: boolean;
    notifications: Notification[];
    setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
    /** Run a callback whenever a new notification arrives. Returns an unsubscribe function. */
    subscribe: (listener: NotificationListener) => () => void;
}

const SocketContext = createContext<SocketContextType | null>(null);

export const useSocket = () => {
    const context = useContext(SocketContext);
    if (!context) {
        throw new Error("useSocket must be used within a SocketProvider");
    }
    return context;
};

/**
 * The backend's own address. When set, the browser opens a real WebSocket to it
 * (no HTTP long-polling). Without it, fall back to the same-origin proxy, which
 * can only carry polling.
 */
const directSocketUrl = process.env.NEXT_PUBLIC_SERVER_URL?.trim().replace(/\/+$/, "") || "";

async function fetchSocketToken() {
    const res = await fetch(`${API_BASE_URL}/notification/socket-token`, {
        credentials: "include",
        cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    return res.ok ? (json?.data?.token as string | undefined) : undefined;
}

const createConnection = () =>
    directSocketUrl
        ? io(directSocketUrl, {
              // WebSocket first; plain HTTP is only a fallback for networks that block WebSockets.
              transports: ["websocket", "polling"],
              tryAllTransports: true,
              // Called on every (re)connect, so each attempt gets a fresh one-minute token.
              auth: (cb) => {
                  fetchSocketToken()
                      .then((token) => cb({ token }))
                      .catch(() => cb({}));
              },
          })
        : io({
              path: `${API_BASE_URL}/socket.io`,
              addTrailingSlash: false,
              transports: ["polling"],
              upgrade: false,
              withCredentials: true,
          });

export const SocketProvider = ({ children }: { children: ReactNode }) => {
    const { user } = useAuthStore((state) => state);
    const userId = user?._id;
    const [socketInstance, setSocketInstance] = useState<Socket | null>(null);
    const [connected, setConnected] = useState(false);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const listenersRef = useRef(new Set<NotificationListener>());
    const router = useRouter();
    const routerRef = useRef(router);
    useEffect(() => {
        routerRef.current = router;
    });

    const subscribe = useCallback((listener: NotificationListener) => {
        listenersRef.current.add(listener);
        return () => {
            listenersRef.current.delete(listener);
        };
    }, []);

    useEffect(() => {
        if (!userId) {
            setSocketInstance(null);
            setConnected(false);
            setNotifications([]);
            return;
        }

        let active = true;
        const fetchNotifications = async () => {
            try {
                const res = await fetch(`${API_BASE_URL}/notification`, {
                    credentials: "include",
                    cache: "no-store",
                });
                if (!res.ok) return;
                const data = await res.json();
                if (active) setNotifications(data.data || []);
            } catch (err) {
                console.error("Fetch notifications error:", err);
            }
        };

        const connection = createConnection();
        setSocketInstance(connection);

        // Reload the list after a reconnect, so anything sent while offline shows up.
        let connectedBefore = false;
        const handleConnect = () => {
            setConnected(true);
            if (connectedBefore) void fetchNotifications();
            connectedBefore = true;
        };
        const handleDisconnect = () => setConnected(false);

        const handleNewNotification = (data: { notification?: Notification }) => {
            const notification = data?.notification;
            if (!notification) return;
            setNotifications((prev) =>
                notification._id && prev.some((item) => item._id === notification._id)
                    ? prev
                    : [notification, ...prev].slice(0, 50),
            );
            const onMessagesPage = window.location.pathname.endsWith("/messages");
            if (!(notification.type === "message" && onMessagesPage)) {
                const link = notification.link;
                toast(notification.message, {
                    action: link?.startsWith("/")
                        ? { label: "View", onClick: () => routerRef.current.push(link) }
                        : undefined,
                });
            }
            listenersRef.current.forEach((listener) => {
                try {
                    listener(notification);
                } catch (error) {
                    console.error("Notification listener failed:", error);
                }
            });
        };

        // Another tab or device marked notifications as read.
        const handleRead = (data: { ids?: string[]; all?: boolean }) => {
            setNotifications((prev) =>
                prev.map((item) =>
                    data?.all || (item._id && data?.ids?.includes(item._id)) ? { ...item, isRead: true } : item,
                ),
            );
        };

        connection.on("connect", handleConnect);
        connection.on("disconnect", handleDisconnect);
        connection.on("new_notification", handleNewNotification);
        connection.on("notifications:read", handleRead);
        void fetchNotifications();

        return () => {
            active = false;
            connection.off("connect", handleConnect);
            connection.off("disconnect", handleDisconnect);
            connection.off("new_notification", handleNewNotification);
            connection.off("notifications:read", handleRead);
            connection.disconnect();
            setSocketInstance((current) => (current === connection ? null : current));
            setConnected(false);
        };
    }, [userId]);

    return (
        <SocketContext.Provider
            value={{
                socket: socketInstance,
                connected,
                notifications,
                setNotifications,
                subscribe,
            }}
        >
            {children}
        </SocketContext.Provider>
    );
};

/**
 * Re-run `onUpdate` when a notification of one of these types arrives, so the
 * page on screen shows the change without a reload.
 */
export function useLiveUpdates(types: string[], onUpdate: (notification: Notification) => void) {
    const { subscribe } = useSocket();
    const callbackRef = useRef(onUpdate);
    const typesKey = types.join(",");

    useEffect(() => {
        callbackRef.current = onUpdate;
    });

    useEffect(() => {
        const wanted = typesKey.split(",");
        return subscribe((notification) => {
            if (notification.type && wanted.includes(notification.type)) callbackRef.current(notification);
        });
    }, [subscribe, typesKey]);
}