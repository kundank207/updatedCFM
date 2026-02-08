import React, { useState, useEffect, useRef } from "react";
import { Search, Send, User, Circle, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useSocket } from "@/contexts/SocketContext";
import { adminApi } from "@/api/adminApi";
import { notificationApi } from "@/api/notificationApi";
import { safeFormatDistanceToNow } from "@/utils/dateUtils";

interface ChatPartner {
    id: number;
    username: string;
    email: string;
    role: string;
    isActive: boolean;
    unreadCount?: number;
}

interface Message {
    id: number;
    content: string;
    senderId: number;
    receiverId: number;
    sentAt: string;
    seen: boolean;
}

export default function AdminChat() {
    const { user } = useAuth();
    const { client, isConnected } = useSocket();
    const [teachers, setTeachers] = useState<any[]>([]);
    const [selectedTeacher, setSelectedTeacher] = useState<any | null>(null);
    const [messages, setMessages] = useState<any[]>([]);
    const [inputText, setInputText] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        if (scrollRef.current) {
            scrollRef.current.scrollIntoView({ behavior: "smooth" });
        }
    };

    // Fetch teachers list
    useEffect(() => {
        const fetchTeachers = async () => {
            try {
                const data = await adminApi.getChatTeachers();
                setTeachers(data);
            } catch (error) {
                console.error("Failed to fetch teachers", error);
            }
        };

        fetchTeachers();
    }, []);

    // Fetch chat history when teacher is selected
    useEffect(() => {
        if (!selectedTeacher) return;

        const loadChat = async () => {
            setIsLoading(true);
            try {
                const data = await adminApi.getChatHistory(selectedTeacher.id);
                setMessages(data);
                // Mark as seen and clear notifications
                await adminApi.markChatAsSeen(selectedTeacher.id);
                await notificationApi.clearChatBySender(selectedTeacher.id);

                // Update local counts
                setTeachers(prev => prev.map(t =>
                    t.id === selectedTeacher.id ? { ...t, unreadCount: 0 } : t
                ));
            } catch (error) {
                console.error("Failed to load chat", error);
            } finally {
                setIsLoading(false);
                setTimeout(scrollToBottom, 100);
            }
        };

        loadChat();
    }, [selectedTeacher]);

    // WebSocket subscription for new messages
    useEffect(() => {
        if (!client || !isConnected || !user) return;

        const topic = `/topic/chat/admin/${user.id}`;
        const subscription = client.subscribe(topic, (message) => {
            const newMsg = JSON.parse(message.body);

            // If message is from current selected teacher, add to messages
            if (selectedTeacher && newMsg.senderId === selectedTeacher.id) {
                setMessages(prev => [...prev, {
                    id: newMsg.id,
                    senderName: selectedTeacher.username,
                    content: newMsg.content,
                    timestamp: newMsg.sentAt,
                    type: "CHAT"
                }]);
                scrollToBottom();
                // Mark as seen immediately
                adminApi.markChatAsSeen(selectedTeacher.id);
                notificationApi.clearChatBySender(selectedTeacher.id);
            } else {
                // Increment unread count for teacher in list
                setTeachers(prev => prev.map(t =>
                    t.id === newMsg.senderId ? { ...t, unreadCount: (t.unreadCount || 0) + 1 } : t
                ));
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [client, isConnected, user, selectedTeacher]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages]);

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputText.trim() || !selectedTeacher || !user) return;

        try {
            const msg = await adminApi.sendPrivateMessage(selectedTeacher.id, inputText);
            setMessages(prev => [...prev, msg]);
            setInputText("");
        } catch (error) {
            console.error("Failed to send message", error);
        }
    };

    const filteredTeachers = teachers.filter(t =>
        (t.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.department || "").toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="flex h-[calc(100vh-200px)] gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Sidebar - Teachers List */}
            <Card className="w-80 flex flex-col overflow-hidden border-none shadow-xl bg-background/50 backdrop-blur-md">
                <div className="p-4 border-b space-y-4">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <MessageSquare className="h-5 w-5 text-primary" />
                        Messages
                    </h2>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search teachers..."
                            className="pl-9 bg-muted/50 border-none focus-visible:ring-1"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>
                <ScrollArea className="flex-1">
                    <div className="p-2 space-y-1">
                        {filteredTeachers.map(teacher => (
                            <button
                                key={teacher.id}
                                onClick={() => setSelectedTeacher(teacher)}
                                className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${selectedTeacher?.id === teacher.id
                                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-[1.02]"
                                    : "hover:bg-muted/80"
                                    }`}
                            >
                                <div className="relative">
                                    <Avatar className="h-10 w-10 border-2 border-background">
                                        <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${teacher.name}`} />
                                        <AvatarFallback>{(teacher.name || "U").substring(0, 2).toUpperCase()}</AvatarFallback>
                                    </Avatar>
                                    {teacher.isOnline && (
                                        <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-background rounded-full" />
                                    )}
                                </div>
                                <div className="flex-1 text-left overflow-hidden">
                                    <p className="font-semibold text-sm truncate">{teacher.name}</p>
                                    <p className={`text-[10px] truncate ${selectedTeacher?.id === teacher.id ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                                        {teacher.department} • {teacher.email}
                                    </p>
                                </div>
                                {teacher.unreadCount && teacher.unreadCount > 0 ? (
                                    <Badge variant="destructive" className="rounded-full h-5 min-w-[20px] flex items-center justify-center">
                                        {teacher.unreadCount}
                                    </Badge>
                                ) : null}
                            </button>
                        ))}
                    </div>
                </ScrollArea>
            </Card>

            {/* Chat Area */}
            <Card className="flex-1 flex flex-col overflow-hidden border-none shadow-xl bg-background/50 backdrop-blur-md">
                {selectedTeacher ? (
                    <>
                        <div className="p-4 border-b flex items-center justify-between bg-muted/30">
                            <div className="flex items-center gap-3">
                                <Avatar className="h-10 w-10">
                                    <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedTeacher.name}`} />
                                    <AvatarFallback>{(selectedTeacher.name || "U").substring(0, 2).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <h3 className="font-bold text-sm">{selectedTeacher.name}</h3>
                                    <div className="flex items-center gap-1.5">
                                        <Circle className={`h-2 w-2 fill-current ${selectedTeacher.isOnline ? "text-green-500" : "text-muted-foreground"}`} />
                                        <span className="text-[10px] text-muted-foreground">
                                            {selectedTeacher.isOnline ? "Online" : "Offline"} • {selectedTeacher.department}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <ScrollArea className="flex-1 p-6">
                            <div className="space-y-4">
                                {messages.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center h-full text-muted-foreground opacity-50 pt-20">
                                        <MessageSquare className="h-12 w-12 mb-4" />
                                        <p>No messages yet. Start the conversation!</p>
                                    </div>
                                ) : (
                                    messages.map((msg, idx) => {
                                        const isMe = msg.senderId === user?.id;
                                        return (
                                            <div key={msg.id || idx} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                                                <div className={`max-w-[70%] space-y-1`}>
                                                    <div className={`p-3 rounded-2xl text-sm shadow-sm ${isMe
                                                        ? "bg-primary text-primary-foreground rounded-tr-none"
                                                        : "bg-muted rounded-tl-none"
                                                        }`}>
                                                        {msg.content}
                                                    </div>
                                                    <p className={`text-[10px] text-muted-foreground px-1 ${isMe ? "text-right" : "text-left"}`}>
                                                        {msg.sentAt ? safeFormatDistanceToNow(msg.sentAt, { addSuffix: true }) : "just now"}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                <div ref={scrollRef} />
                            </div>
                        </ScrollArea>

                        <form onSubmit={handleSendMessage} className="p-4 bg-muted/30 border-t flex gap-2">
                            <Input
                                placeholder="Write a message..."
                                className="flex-1 bg-background border-none focus-visible:ring-1"
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                            />
                            <Button type="submit" size="icon" disabled={!inputText.trim()}>
                                <Send className="h-4 w-4" />
                            </Button>
                        </form>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground bg-muted/10">
                        <div className="p-8 rounded-full bg-primary/5 mb-4">
                            <MessageSquare className="h-12 w-12 text-primary/40" />
                        </div>
                        <h3 className="text-xl font-semibold text-foreground">Select a contact</h3>
                        <p className="max-w-[250px] text-center mt-2">
                            Choose a teacher from the list to start a real-time conversation.
                        </p>
                    </div>
                )}
            </Card>
        </div>
    );
}
