package com.mitmeerut.CFM_Portal.Controller;

import com.mitmeerut.CFM_Portal.Model.*;
import com.mitmeerut.CFM_Portal.Repository.*;
import com.mitmeerut.CFM_Portal.dto.FacultyPerformanceDTO;
import com.mitmeerut.CFM_Portal.security.user.CustomUserDetails;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

import com.mitmeerut.CFM_Portal.dto.HODOverviewDTO;
import com.mitmeerut.CFM_Portal.dto.FacultyPerformanceDTO;
import java.time.format.DateTimeFormatter;

@RestController
@RequestMapping("/api/hod")
@CrossOrigin(origins = { "http://localhost:5000", "http://localhost:5173" }, allowCredentials = "true")
@PreAuthorize("hasRole('HOD')")
class HODController {

    private final TeacherRepository teacherRepository;
    private final CourseRepository courseRepository;
    private final CourseFileRepository courseFileRepository;
    private final ActivityLogRepository activityLogRepository;
    private final DepartmentEventRepository departmentEventRepository;
    private final DepartmentRepository departmentRepository;

    private final UserRepository userRepository;

    public HODController(TeacherRepository teacherRepository, CourseRepository courseRepository,
            CourseFileRepository courseFileRepository, ActivityLogRepository activityLogRepository,
            DepartmentEventRepository departmentEventRepository, DepartmentRepository departmentRepository,
            UserRepository userRepository) {
        this.teacherRepository = teacherRepository;
        this.courseRepository = courseRepository;
        this.courseFileRepository = courseFileRepository;
        this.activityLogRepository = activityLogRepository;
        this.departmentEventRepository = departmentEventRepository;
        this.departmentRepository = departmentRepository;
        this.userRepository = userRepository;
    }

    private CustomUserDetails getCurrentUser() {
        return (CustomUserDetails) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
    }

    @GetMapping("/faculty")
    public ResponseEntity<?> getFaculty() {
        Long deptId = getCurrentUser().getDepartmentId();
        if (deptId == null)
            return ResponseEntity.badRequest().body("No department found");

        List<User> users = userRepository.findByTeacher_DepartmentId(deptId);

        List<Map<String, Object>> response = users.stream().map(u -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", u.getTeacher() != null ? u.getTeacher().getId() : null);
            map.put("userId", u.getId()); // Helper field
            map.put("name", u.getTeacher() != null ? u.getTeacher().getName() : u.getUsername());
            map.put("email", u.getEmail());
            map.put("role", u.getRole());
            map.put("isActive", u.getIsActive());
            map.put("designation", u.getTeacher() != null ? u.getTeacher().getDesignation() : "N/A");

            // Department info (redundant but good for completeness)
            if (u.getTeacher() != null && u.getTeacher().getDepartment() != null) {
                Map<String, String> dept = new HashMap<>();
                dept.put("name", u.getTeacher().getDepartment().getName());
                map.put("department", dept);
            }

            return map;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(response);
    }

    @GetMapping("/overview")
    public ResponseEntity<?> getOverview() {
        Long deptId = getCurrentUser().getDepartmentId();
        if (deptId == null)
            return ResponseEntity.badRequest().body("No department found");

        List<Teacher> teachers = teacherRepository.findByDepartmentId(deptId);
        List<Course> courses = courseRepository.findByDepartmentId(deptId);
        List<CourseFile> files = courseFileRepository.findByDepartmentId(deptId);
        long pending = files.stream().filter(f -> "SUBMITTED".equals(f.getStatus())).count();

        // Course Distribution (Real grouping by Program Name)
        Map<String, Long> distribution = courses.stream()
                .collect(Collectors.groupingBy(c -> c.getProgram() != null ? c.getProgram().getName() : "Unknown",
                        Collectors.counting()));

        List<Map<String, Object>> courseDistData = distribution.entrySet().stream().map(e -> {
            Map<String, Object> m = new HashMap<>();
            m.put("name", e.getKey());
            m.put("value", e.getValue());
            return m;
        }).collect(Collectors.toList());

        // Weekly Engagement (Real activity logs trend)
        List<Map<String, Object>> weeklyData = new ArrayList<>();
        LocalDateTime now = LocalDateTime.now();
        for (int i = 3; i >= 0; i--) {
            LocalDateTime start = now.minusWeeks(i + 1);
            LocalDateTime end = now.minusWeeks(i);

            long activityCount = 0;
            for (Teacher t : teachers) {
                activityCount += activityLogRepository.findByActor_Id(t.getId()).stream()
                        .filter(l -> l.getCreatedAt().isAfter(start) && l.getCreatedAt().isBefore(end))
                        .count();
            }
            Map<String, Object> week = new HashMap<>();
            week.put("name", "Week " + (4 - i));
            week.put("activity", activityCount);
            weeklyData.add(week);
        }

        // Activity Percent (Teachers with logs in last 7 days / Total Teachers)
        long activeTeachers = 0;
        LocalDateTime sevenDaysAgo = now.minusDays(7);
        for (Teacher t : teachers) {
            boolean active = activityLogRepository.findByActor_Id(t.getId()).stream()
                    .anyMatch(l -> l.getCreatedAt().isAfter(sevenDaysAgo));
            if (active)
                activeTeachers++;
        }
        double activityPercent = teachers.isEmpty() ? 0 : (double) activeTeachers / teachers.size() * 100;

        HODOverviewDTO overview = new HODOverviewDTO(
                teachers.size(),
                courses.size(),
                pending,
                weeklyData,
                courseDistData,
                activityPercent);

        return ResponseEntity.ok(overview);
    }

    @GetMapping("/faculty-performance")
    public ResponseEntity<?> getFacultyPerformance() {
        Long deptId = getCurrentUser().getDepartmentId();
        List<Teacher> teachers = teacherRepository.findByDepartmentId(deptId);

        List<FacultyPerformanceDTO> performance = teachers.stream().map(t -> {
            List<CourseFile> files = courseFileRepository.findByCreatedById(t.getId());
            long totalUploads = files.size();
            long approved = files.stream().filter(f -> "APPROVED".equals(f.getStatus())).count();
            double approvalRate = totalUploads == 0 ? 0 : (double) approved / totalUploads * 100;

            // Last activity
            List<Activity_Log> logs = activityLogRepository.findByActor_Id(t.getId());
            LocalDateTime lastActivity = logs.isEmpty() ? null : logs.get(0).getCreatedAt();

            // Engagement score (simple logic: uploads + approved files / 2)
            double score = totalUploads > 0 ? (totalUploads * 10 + approved * 20) / 10.0 : 0;
            if (score > 100)
                score = 100;

            return new FacultyPerformanceDTO(
                    t.getId(),
                    t.getName(),
                    t.getDesignation(),
                    t.getEmailOfficial(),
                    0, // totalCourses to be calculated if needed
                    totalUploads,
                    approvalRate,
                    lastActivity,
                    score);
        }).collect(Collectors.toList());

        return ResponseEntity.ok(performance);
    }

    @GetMapping("/calendar")
    public ResponseEntity<?> getCalendar() {
        Long deptId = getCurrentUser().getDepartmentId();
        return ResponseEntity.ok(departmentEventRepository.findByDepartmentId(deptId));
    }

    @PostMapping("/calendar")
    public ResponseEntity<?> addEvent(@RequestBody DepartmentEvent event) {
        Long deptId = getCurrentUser().getDepartmentId();
        Department dept = departmentRepository.findById(deptId).orElse(null);
        if (dept == null)
            return ResponseEntity.badRequest().body("Dept not found");

        event.setDepartment(dept);
        event.setCreatedBy(getCurrentUser().getTeacher());
        return ResponseEntity.ok(departmentEventRepository.save(event));
    }

    @DeleteMapping("/calendar/{id}")
    public ResponseEntity<?> deleteEvent(@PathVariable("id") Long id) {
        departmentEventRepository.deleteById(id);
        return ResponseEntity.ok("Deleted");
    }
}
