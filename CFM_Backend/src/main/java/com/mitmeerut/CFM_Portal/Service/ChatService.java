package com.mitmeerut.CFM_Portal.Service;

import com.mitmeerut.CFM_Portal.Entity.ChatMessage;
import java.util.List;

public interface ChatService {
    ChatMessage sendMessage(ChatMessage message);

    List<ChatMessage> getChatHistory(Long user1Id, Long user2Id);

    void markAsSeen(Long receiverId, Long senderId);
}
