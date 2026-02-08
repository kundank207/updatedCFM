package com.mitmeerut.CFM_Portal.Controller;

import com.mitmeerut.CFM_Portal.Entity.ChatMessage;
import com.mitmeerut.CFM_Portal.Service.ChatService;
import com.mitmeerut.CFM_Portal.security.user.CustomUserDetails;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/chat")
@CrossOrigin(origins = { "http://localhost:5000", "http://localhost:5173" }, allowCredentials = "true")
public class ChatController {

    private final ChatService chatService;

    @Autowired
    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @PostMapping("/send")
    public ResponseEntity<ChatMessage> sendMessage(@RequestBody ChatMessage message,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        // Set sender ID from authenticated user
        message.setSenderId(userDetails.getUser().getId());
        ChatMessage saved = chatService.sendMessage(message);
        return ResponseEntity.ok(saved);
    }

    @GetMapping("/history/{otherUserId}")
    public ResponseEntity<List<ChatMessage>> getHistory(@PathVariable("otherUserId") Long otherUserId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long currentUserId = userDetails.getUser().getId();
        List<ChatMessage> history = chatService.getChatHistory(currentUserId, otherUserId);
        return ResponseEntity.ok(history);
    }

    @PostMapping("/seen/{senderId}")
    public ResponseEntity<Void> markAsSeen(@PathVariable("senderId") Long senderId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long currentUserId = userDetails.getUser().getId();
        chatService.markAsSeen(currentUserId, senderId);
        return ResponseEntity.ok().build();
    }
}
