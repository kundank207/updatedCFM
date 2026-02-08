import React, { useState, useEffect, useRef } from "react";
import { MessageCircle, X, Send, Minimize2, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSocket } from "@/contexts/SocketContext";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/utils/authFetch";
import { safeFormatDistanceToNow } from "@/utils/dateUtils";
import { notificationApi } from "@/api/notificationApi";

interface ChatMessage {
    id?: number;
    senderId?: number;
    senderName: string;
    content: string;
    timestamp: string;
    type: "CHAT" | "JOIN" | "LEAVE";
}

export function ChatWidget(): React.ReactElement | null {
    const { user } = useAuth();
    const { client, isConnected } = useSocket();
    const [isOpen, setIsOpen] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);
    const [activeTab, setActiveTab] = useState<"department" | "admin">("department");
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputText, setInputText] = useState("");
    const scrollRef = useRef<HTMLDivElement>(null);

    const departmentId = user?.departmentId || 1;
    const departmentTopic = `/topic/department/${departmentId}`;
    const adminTopic = user ? `/topic/chat/teacher/${user.id}` : "";

    const activeTopic = activeTab === "department" ? departmentTopic : adminTopic;

    useEffect(() => {
        if (isOpen) {
            setMessages([]); // Clear and reload for new context
            loadChatHistory();

            if (activeTab === 'admin') {
                notificationApi.clearChatBySender(1); // Assuming admin ID 1
            }
        }
    }, [isOpen, activeTab]);

    useEffect(() => {
        if (!client || !isConnected || !isOpen || !activeTopic) return;

        const subscription = client.subscribe(activeTopic, (message) => {
            const chatMsg = JSON.parse(message.body);
            // Transform backend Message entity to frontend ChatMessage if needed
            const formattedMsg: ChatMessage = {
                id: chatMsg.id,
                senderName: chatMsg.senderName || (chatMsg.senderId === user?.id ? user?.username : "Admin"),
                content: chatMsg.content,
                timestamp: chatMsg.timestamp || chatMsg.sentAt || new Date().toISOString(),
                type: "CHAT"
            };
            setMessages((prev) => [...prev, formattedMsg]);
            scrollToBottom();
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [client, isConnected, isOpen, activeTopic]);

    useEffect(() => {
        scrollToBottom();
    }, [messages, isOpen]);

    const loadChatHistory = async () => {
        try {
            let url = "";
            if (activeTab === "department") {
                url = `/api/chat/history?type=DEPARTMENT&id=${departmentId}`;
            } else {
                url = `/api/chat/private/history/1`; // Assuming admin ID 1 is the help desk
            }

            const res = await authFetch(url);
            if (res.ok) {
                const data = await res.json();
                const formatted = data.map((m: any) => ({
                    id: m.id,
                    senderName: m.sender?.username || m.senderName || (m.senderId === user?.id ? user?.username : "Admin"),
                    content: m.content,
                    timestamp: m.sentAt || m.timestamp,
                    type: "CHAT"
                }));
                setMessages(formatted);
            }
        } catch (error) {
            console.error("Failed to load chat history", error)
        }
    };

    const scrollToBottom = () => {
        if (scrollRef.current) {
            scrollRef.current.scrollIntoView({ behavior: "smooth" });
        }
    };

    const sendMessage = async () => {
        if (!inputText.trim() || !client || !isConnected) return;

        if (activeTab === "department") {
            const chatMessage = {
                sender: user?.username,
                content: inputText,
                type: 'CHAT',
                channelType: 'DEPARTMENT',
                channelId: departmentId
            };
            client.publish({
                destination: "/app/chat.sendMessage",
                body: JSON.stringify(chatMessage),
            });
        } else {
            // Private message to Admin
            try {
                const res = await authFetch(`/api/chat/private/send`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ receiverId: 1, content: inputText }) // To Admin
                });
                if (res.ok) {
                    const msg = await res.json();
                    setMessages(prev => [...prev, {
                        id: msg.id,
                        senderName: user?.username || "Me",
                        content: msg.content,
                        timestamp: msg.sentAt,
                        type: "CHAT"
                    }]);
                }
            } catch (error) {
                console.error("Failed to send private message", error);
            }
        }

        setInputText("");
    };

    if (!user || user.role === "ADMIN") return null;

    if (!isOpen) {
        return (
            <Button
                className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50 transition-all hover:scale-110 bg-primary"
                onClick={() => setIsOpen(true)}
            >
                <MessageCircle className="h-6 w-6" />
            </Button>
        );
    }

    return (
        <Card className={`fixed right-6 z-50 shadow-2xl transition-all duration-300 flex flex-col ${isMinimized ? "bottom-6 h-14 w-72" : "bottom-6 h-[520px] w-80 md:w-96"
            }`}>
            <CardHeader className="p-0 border-b bg-primary text-primary-foreground rounded-t-lg overflow-hidden shrink-0">
                <div className="p-3 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2">
                        <MessageCircle className="h-4 w-4" />
                        <CardTitle className="text-sm font-medium">Communication</CardTitle>
                    </div>
                    <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-primary-foreground hover:bg-white/20" onClick={() => setIsMinimized(!isMinimized)}>
                            {isMinimized ? <Maximize2 className="h-3 w-3" /> : <Minimize2 className="h-3 w-3" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-primary-foreground hover:bg-white/20" onClick={() => setIsOpen(false)}>
                            <X className="h-3 w-3" />
                        </Button>
                    </div>
                </div>
                {!isMinimized && (
                    <div className="flex bg-primary/20 p-1 mx-2 mb-2 rounded-lg">
                        <button
                            className={`flex-1 py-1 text-[10px] font-semibold rounded-md transition-all ${activeTab === 'department' ? 'bg-white text-primary shadow-sm' : 'text-primary-foreground/70 hover:text-primary-foreground'}`}
                            onClick={() => setActiveTab('department')}
                        >
                            DEPARTMENT
                        </button>
                        <button
                            className={`flex-1 py-1 text-[10px] font-semibold rounded-md transition-all ${activeTab === 'admin' ? 'bg-white text-primary shadow-sm' : 'text-primary-foreground/70 hover:text-primary-foreground'}`}
                            onClick={() => setActiveTab('admin')}
                        >
                            ADMIN HELP
                        </button>
                    </div>
                )}
            </CardHeader>

            {!isMinimized && (
                <>
                    <CardContent className="flex-1 p-0 overflow-hidden flex flex-col bg-background">
                        <ScrollArea className="flex-1 p-4">
                            <div className="flex flex-col gap-3">
                                {messages.map((msg, idx) => {
                                    const isMe = msg.senderName === user.username;
                                    return (
                                        <div
                                            key={msg.id || idx}
                                            className={`flex gap-2 max-w-[85%] ${isMe ? "ml-auto flex-row-reverse" : ""} `}
                                        >
                                            {!isMe && (
                                                <Avatar className="h-7 w-7 mt-1 border">
                                                    <AvatarFallback className="text-[10px] bg-muted">
                                                        {msg.senderName?.substring(0, 2).toUpperCase()}
                                                    </AvatarFallback>
                                                </Avatar>
                                            )}
                                            <div className="space-y-1">
                                                {!isMe && <p className="text-[10px] text-muted-foreground ml-1">{msg.senderName}</p>}
                                                <div
                                                    className={`p-2.5 rounded-2xl text-sm shadow-sm ${isMe
                                                        ? "bg-primary text-primary-foreground rounded-tr-none"
                                                        : "bg-muted rounded-tl-none text-foreground"
                                                        } `}
                                                >
                                                    <p>{msg.content}</p>
                                                    <span className="text-[9px] opacity-70 block text-right mt-1">
                                                        {msg.timestamp ? safeFormatDistanceToNow(msg.timestamp, { addSuffix: true }) : "just now"}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                                <div ref={scrollRef} />
                            </div>
                        </ScrollArea>
                    </CardContent>

                    <div className="p-3 border-t bg-background mt-auto shadow-[0_-4px_10px_rgba(0,0,0,0.03)]">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                sendMessage();
                            }}
                            className="flex gap-2"
                        >
                            <Input
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                placeholder={activeTab === 'admin' ? "Ask Admin..." : "Message Department..."}
                                className="flex-1 bg-muted/30 border-none focus-visible:ring-1"
                            />
                            <Button type="submit" size="icon" disabled={!inputText.trim()} className="shrink-0">
                                <Send className="h-4 w-4" />
                            </Button>
                        </form>
                    </div>
                </>
            )}
        </Card>
    );
}
