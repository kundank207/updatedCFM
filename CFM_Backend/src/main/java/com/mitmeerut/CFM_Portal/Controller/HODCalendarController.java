package com.mitmeerut.CFM_Portal.Controller;

import com.mitmeerut.CFM_Portal.Model.CalendarEvent;
import com.mitmeerut.CFM_Portal.Repository.CalendarEventRepository;
import com.mitmeerut.CFM_Portal.security.user.CustomUserDetails;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/hod/calendar")
@CrossOrigin(origins = { "http://localhost:5000", "http://localhost:5173" }, allowCredentials = "true")
@PreAuthorize("hasRole('HOD')")
public class HODCalendarController {

    private final CalendarEventRepository calendarEventRepository;

    public HODCalendarController(CalendarEventRepository calendarEventRepository) {
        this.calendarEventRepository = calendarEventRepository;
    }

    @GetMapping("/events")
    public ResponseEntity<?> getEvents(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestParam(required = false) String month) {

        Long deptId = userDetails.getDepartmentId();
        if (deptId == null)
            return ResponseEntity.badRequest().body("Department not assigned");

        List<CalendarEvent> events;
        if (month != null && !month.isEmpty()) {
            YearMonth ym = YearMonth.parse(month);
            LocalDate start = ym.atDay(1);
            LocalDate end = ym.atEndOfMonth();
            events = calendarEventRepository.findByDepartmentAndMonth(deptId, start, end);
        } else {
            events = calendarEventRepository.findByDepartmentId(deptId);
        }

        List<CalendarEvent> upcoming = calendarEventRepository.findUpcomingEvents(deptId, LocalDate.now());

        Map<String, Object> response = new HashMap<>();
        response.put("events", events);
        response.put("upcoming", upcoming);

        return ResponseEntity.ok(response);
    }

    @PostMapping("/events")
    public ResponseEntity<?> createEvent(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody CalendarEvent event) {

        event.setDepartmentId(userDetails.getDepartmentId());
        event.setCreatedBy(userDetails.getUserId());
        CalendarEvent saved = calendarEventRepository.save(event);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/events/{id}")
    public ResponseEntity<?> updateEvent(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id,
            @RequestBody CalendarEvent eventDetails) {

        return calendarEventRepository.findById(id).map(event -> {
            if (!event.getDepartmentId().equals(userDetails.getDepartmentId())) {
                return ResponseEntity.status(403).build();
            }
            event.setTitle(eventDetails.getTitle());
            event.setDate(eventDetails.getDate());
            event.setType(eventDetails.getType());
            event.setAllDay(eventDetails.getAllDay());
            event.setDescription(eventDetails.getDescription());
            return ResponseEntity.ok(calendarEventRepository.save(event));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/events/{id}")
    public ResponseEntity<?> deleteEvent(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        return calendarEventRepository.findById(id).map(event -> {
            if (!event.getDepartmentId().equals(userDetails.getDepartmentId())) {
                return ResponseEntity.status(403).build();
            }
            calendarEventRepository.delete(event);
            return ResponseEntity.ok().build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
