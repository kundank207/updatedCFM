package com.mitmeerut.CFM_Portal.Service;

import com.mitmeerut.CFM_Portal.Entity.ChatMessage;
import com.mitmeerut.CFM_Portal.Repository.ChatMessageRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional
public class ChatServiceImpl implements ChatService {

    private final ChatMessageRepository chatMessageRepository;

    @Autowired
    public ChatServiceImpl(ChatMessageRepository chatMessageRepository) {
        this.chatMessageRepository = chatMessageRepository;
    }

    @Override
    public ChatMessage sendMessage(ChatMessage message) {
        return chatMessageRepository.save(message);
    }

    @Override
    public List<ChatMessage> getChatHistory(Long user1Id, Long user2Id) {
        return chatMessageRepository.findMessagesBetween(user1Id, user2Id);
    }

    @Override
    public void markAsSeen(Long receiverId, Long senderId) {
        List<ChatMessage> messages = chatMessageRepository.findMessagesBetween(receiverId, senderId);
        List<ChatMessage> unseen = messages.stream()
                .filter(m -> m.getReceiverId().equals(receiverId) && m.getSenderId().equals(senderId) && !m.isSeen())
                .collect(Collectors.toList());

        unseen.forEach(m -> m.setSeen(true));
        chatMessageRepository.saveAll(unseen);
    }
}
