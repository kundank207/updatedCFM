package com.mitmeerut.CFM_Portal.Controller;

import com.mitmeerut.CFM_Portal.Model.*;
import com.mitmeerut.CFM_Portal.Repository.*;
import com.mitmeerut.CFM_Portal.Service.EmailService;
import com.mitmeerut.CFM_Portal.security.user.CustomUserDetails;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/hod")
@CrossOrigin(origins = { "http://localhost:5000", "http://localhost:5173" }, allowCredentials = "true")
@PreAuthorize("hasRole('HOD')")
public class HODFacultyPerformanceController {

    private final TeacherRepository teacherRepository;
    private final CourseRepository courseRepository;
    private final CourseFileRepository courseFileRepository;
    private final CourseTeacherRepository courseTeacherRepository;
    private final DocumentRepository documentRepository;
    private final HeadingRepository headingRepository;
    private final ActivityLogRepository activityLogRepository;
    private final AppreciationRepository appreciationRepository;
    private final EmailService emailService;
    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;
    private final TemplateRepository templateRepository;

    public HODFacultyPerformanceController(TeacherRepository teacherRepository,
            CourseRepository courseRepository,
            CourseFileRepository courseFileRepository,
            CourseTeacherRepository courseTeacherRepository,
            DocumentRepository documentRepository,
            HeadingRepository headingRepository,
            ActivityLogRepository activityLogRepository,
            AppreciationRepository appreciationRepository,
            EmailService emailService,
            UserRepository userRepository,
            NotificationRepository notificationRepository,
            TemplateRepository templateRepository) {
        this.teacherRepository = teacherRepository;
        this.courseRepository = courseRepository;
        this.courseFileRepository = courseFileRepository;
        this.courseTeacherRepository = courseTeacherRepository;
        this.documentRepository = documentRepository;
        this.headingRepository = headingRepository;
        this.activityLogRepository = activityLogRepository;
        this.appreciationRepository = appreciationRepository;
        this.emailService = emailService;
        this.userRepository = userRepository;
        this.notificationRepository = notificationRepository;
        this.templateRepository = templateRepository;
    }

    /**
     * Faculty Performance Table Data
     */
    @GetMapping("/faculty/performance")
    public ResponseEntity<List<Map<String, Object>>> getFacultyPerformance(
            @AuthenticationPrincipal CustomUserDetails user) {
        Long deptId = user.getDepartmentId();
        if (deptId == null)
            return ResponseEntity.badRequest().build();

        List<Teacher> teachers = teacherRepository.findByDepartmentId(deptId);
        List<Map<String, Object>> performanceList = new ArrayList<>();

        for (Teacher t : teachers) {
            Map<String, Object> stat = new HashMap<>();

            // 1. Active Courses
            long activeCourses = courseTeacherRepository.findByTeacherId(t.getId()).size();

            // 2. Total Uploads (Across all course files created by this teacher)
            long totalUploads = getTeacherUploadCount(t);

            // 3. Status Calculation
            String status = "Average";
            if (totalUploads > 20 && activeCourses >= 1)
                status = "Excellent";
            else if (totalUploads > 5)
                status = "Good";

            stat.put("id", t.getId());
            stat.put("name", t.getName());
            stat.put("email", t.getEmailOfficial());
            stat.put("designation", t.getDesignation());
            stat.put("role", "Teacher"); // Default for performance list
            stat.put("activeCourses", activeCourses);
            stat.put("totalUploads", totalUploads);
            stat.put("status", status);

            performanceList.add(stat);
        }

        return ResponseEntity.ok(performanceList);
    }

    /**
     * Top Performer Card
     */
    @GetMapping("/faculty/top-performer")
    public ResponseEntity<Map<String, Object>> getTopPerformer(@AuthenticationPrincipal CustomUserDetails user) {
        Long deptId = user.getDepartmentId();
        List<Teacher> teachers = teacherRepository.findByDepartmentId(deptId);

        Teacher top = null;
        long maxUploads = -1;

        for (Teacher t : teachers) {
            long uploads = getTeacherUploadCount(t);
            if (uploads > maxUploads) {
                maxUploads = uploads;
                top = t;
            }
        }

        if (top == null)
            return ResponseEntity.noContent().build();

        Map<String, Object> result = new HashMap<>();
        result.put("name", top.getName());
        result.put("reason", "Highest uploads this month (" + maxUploads + " files)");
        result.put("uploads", maxUploads);
        result.put("designation", top.getDesignation());

        return ResponseEntity.ok(result);
    }

    /**
     * Most Active Faculty Card
     */
    @GetMapping("/faculty/most-active")
    public ResponseEntity<Map<String, Object>> getMostActive(@AuthenticationPrincipal CustomUserDetails user) {
        Long deptId = user.getDepartmentId();
        List<Teacher> teachers = teacherRepository.findByDepartmentId(deptId);

        Teacher mostActive = null;
        LocalDateTime latest = null;

        for (Teacher t : teachers) {
            List<Activity_Log> logs = activityLogRepository.findByActor_Id(t.getId());
            if (!logs.isEmpty()) {
                LocalDateTime logTime = logs.stream()
                        .map(Activity_Log::getCreatedAt)
                        .max(LocalDateTime::compareTo)
                        .orElse(null);

                if (logTime != null && (latest == null || logTime.isAfter(latest))) {
                    latest = logTime;
                    mostActive = t;
                }
            }
        }

        if (mostActive == null)
            return ResponseEntity.noContent().build();

        Map<String, Object> result = new HashMap<>();
        result.put("name", mostActive.getName());
        result.put("lastActivity", latest);
        result.put("uploads", getTeacherUploadCount(mostActive));

        return ResponseEntity.ok(result);
    }

    /**
     * Department Course Coverage Card
     */
    @GetMapping("/department/course-coverage")
    public ResponseEntity<Map<String, Object>> getCourseCoverage(@AuthenticationPrincipal CustomUserDetails user) {
        Long deptId = user.getDepartmentId();
        List<Course> courses = courseRepository.findByDepartmentId(deptId);

        if (courses.isEmpty()) {
            return ResponseEntity.ok(Map.of("coverage", 0, "total", 0, "active", 0));
        }

        long activeCourses = 0;
        for (Course c : courses) {
            // Check if ANY course file for this course has at least one document
            boolean hasContent = false;
            List<CourseFile> cFiles = courseFileRepository.findByCourse_Id(c.getId());

            for (CourseFile cf : cFiles) {
                List<Heading> headings = headingRepository.findByCourseFileId(cf.getId());
                for (Heading h : headings) {
                    if (documentRepository.existsByHeading(h)) {
                        hasContent = true;
                        break;
                    }
                }
                if (hasContent)
                    break;
            }
            if (hasContent)
                activeCourses++;
        }

        double percent = (double) activeCourses / courses.size() * 100;

        Map<String, Object> result = new HashMap<>();
        result.put("coverage", Math.round(percent));
        result.put("total", courses.size());
        result.put("active", activeCourses);

        return ResponseEntity.ok(result);
    }

    // --- Helpers ---

    private long getTeacherUploadCount(Teacher teacher) {
        List<CourseFile> files = courseFileRepository.findByCreatedById(teacher.getId());
        long count = 0;
        for (CourseFile cf : files) {
            List<Heading> headings = headingRepository.findByCourseFileId(cf.getId());
            for (Heading h : headings) {
                count += documentRepository.findByHeading_Id(h.getId()).size();
            }
        }
        return count;
    }

    /**
     * 1. Send Appreciation to Teacher
     */
    @PostMapping("/faculty/appreciation/send")
    public ResponseEntity<?> sendAppreciation(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody Map<String, Object> payload) {

        Long teacherId = Long.valueOf(payload.get("teacherId").toString());
        String message = payload.get("message").toString();

        Teacher teacher = teacherRepository.findById(teacherId).orElse(null);
        if (teacher == null)
            return ResponseEntity.notFound().build();

        // Security check: Only HOD of same department
        if (!teacher.getDepartment().getId().equals(userDetails.getDepartmentId())) {
            return ResponseEntity.status(403).body(Map.of("error", "Unauthorized department access"));
        }

        User sender = userRepository.findById(userDetails.getUserId()).orElse(null);
        if (sender == null)
            return ResponseEntity.status(401).build();

        // 1. Save record
        Appreciation appreciation = new Appreciation(sender, teacher, message);
        appreciationRepository.save(appreciation);

        // 2. Send Notification to Teacher's User account
        User receiverUser = userRepository.findAll().stream()
                .filter(u -> u.getTeacher() != null && u.getTeacher().getId().equals(teacherId))
                .findFirst().orElse(null);

        if (receiverUser != null) {
            Notification note = new Notification();
            note.setUser(receiverUser);
            note.setSender(sender);
            note.setTitle("You received an Appreciation!");
            note.setMessage("HOD " + sender.getUsername() + " says: " + message);
            note.setType("APPRECIATION");
            note.setCreatedAt(LocalDateTime.now());
            notificationRepository.save(note);
        }

        // 3. Optional Email
        if (teacher.getEmailOfficial() != null) {
            emailService.sendEmail(
                    teacher.getEmailOfficial(),
                    "New Appreciation from HOD",
                    "Hello " + teacher.getName()
                            + ",\n\nYou have received a new appreciation message from your HOD:\n\n\"" + message
                            + "\"\n\nKeep up the great work!\nCFM Portal");
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Appreciation sent successfully"));
    }

    /**
     * 2. View Teacher Activity
     */
    @GetMapping("/teacher/{id}/activity")
    public ResponseEntity<?> getTeacherActivity(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long id) {

        Teacher teacher = teacherRepository.findById(id).orElse(null);
        if (teacher == null)
            return ResponseEntity.notFound().build();

        // Security check
        if (!teacher.getDepartment().getId().equals(userDetails.getDepartmentId())) {
            return ResponseEntity.status(403).build();
        }

        List<Activity_Log> logs = activityLogRepository.findByActor_Id(id).stream()
                .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
                .collect(Collectors.toList());

        List<CourseFile> files = courseFileRepository.findByCreatedById(id);

        // Find user to get template count (createdBy is userId)
        User teacherUser = userRepository.findAll().stream()
                .filter(u -> u.getTeacher() != null && u.getTeacher().getId().equals(id))
                .findFirst().orElse(null);

        long templatesCreated = 0;
        if (teacherUser != null) {
            templatesCreated = templateRepository.findByCreatedBy(teacherUser.getId()).size();
        }

        Map<String, Object> stats = new HashMap<>();
        stats.put("name", teacher.getName());
        stats.put("designation", teacher.getDesignation());
        stats.put("uploads", getTeacherUploadCount(teacher));
        stats.put("courseFiles", files.size());
        stats.put("approvals", files.stream().filter(f -> "APPROVED".equals(f.getStatus())).count());
        stats.put("templates", templatesCreated);

        Map<String, Object> result = new HashMap<>();
        result.put("stats", stats);
        result.put("logs", logs);
        result.put("files", files);

        return ResponseEntity.ok(result);
    }

    /**
     * 3. View Missing Coverage
     */
    @GetMapping("/courses/missing-materials")
    public ResponseEntity<?> getMissingCoverage(@AuthenticationPrincipal CustomUserDetails userDetails) {
        Long deptId = userDetails.getDepartmentId();
        List<Course> courses = courseRepository.findByDepartmentId(deptId);

        List<Map<String, Object>> missing = new ArrayList<>();

        for (Course c : courses) {
            List<CourseFile> cFiles = courseFileRepository.findByCourse_Id(c.getId());
            boolean hasMaterials = false;

            for (CourseFile cf : cFiles) {
                List<Heading> headings = headingRepository.findByCourseFileId(cf.getId());
                for (Heading h : headings) {
                    if (documentRepository.existsByHeading(h)) {
                        hasMaterials = true;
                        break;
                    }
                }
                if (hasMaterials)
                    break;
            }

            if (!hasMaterials) {
                Map<String, Object> item = new HashMap<>();
                item.put("id", c.getId());
                item.put("code", c.getCode());
                item.put("title", c.getTitle());

                // Get assigned teachers
                List<CourseTeacher> assignments = courseTeacherRepository.findByCourseId(c.getId());
                List<String> assignedTeachers = assignments.stream()
                        .map(a -> a.getTeacher().getName())
                        .collect(Collectors.toList());

                item.put("assignedTeachers", assignedTeachers);
                missing.add(item);
            }
        }

        return ResponseEntity.ok(missing);
    }

    /**
     * 4. Email Department Faculty
     */
    @PostMapping("/email/department")
    public ResponseEntity<?> emailDepartment(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @RequestBody Map<String, String> payload) {

        String subject = payload.get("subject");
        String body = payload.get("body");

        if (subject == null || body == null) {
            return ResponseEntity.badRequest().body("Subject and Body are required");
        }

        Long deptId = userDetails.getDepartmentId();
        List<Teacher> teachers = teacherRepository.findByDepartmentId(deptId);

        int sentCount = 0;
        for (Teacher t : teachers) {
            if (t.getEmailOfficial() != null && !t.getEmailOfficial().isEmpty()) {
                emailService.sendEmail(t.getEmailOfficial(), subject, body);
                sentCount++;
            }
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Email sent to " + sentCount + " faculty members"));
    }

    /**
     * 5. Weekly Engagement Chart Data
     */
    @GetMapping("/department/weekly-engagement")
    public ResponseEntity<Map<String, Object>> getWeeklyEngagement(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Long deptId = userDetails.getDepartmentId();
        LocalDateTime now = LocalDateTime.now();
        List<Map<String, Object>> weeklyData = new ArrayList<>();

        long[] counts = new long[4];

        for (int i = 3; i >= 0; i--) {
            LocalDateTime start = now.minusWeeks(i + 1);
            LocalDateTime end = now.minusWeeks(i);

            long activityCount = 0;

            // 1. From Activity Logs
            activityCount += activityLogRepository.countByDepartmentAndInterval(deptId, start, end);

            // 2. From Document Uploads
            activityCount += documentRepository.countByDepartmentAndInterval(deptId, start, end);

            // 3. From Course File Creation
            activityCount += courseFileRepository.countByDepartmentAndInterval(deptId, start, end);

            // 4. From Template Creation
            activityCount += templateRepository.countByDepartmentAndInterval(deptId, start, end);

            counts[3 - i] = activityCount;

            Map<String, Object> week = new HashMap<>();
            week.put("name", "Week " + (4 - i));
            week.put("activity", activityCount);
            weeklyData.add(week);
        }

        // Calculate % change relative to previous week
        double percentChange = 0;
        if (counts[2] > 0) {
            percentChange = ((double) (counts[3] - counts[2]) / counts[2]) * 100;
        } else if (counts[3] > 0) {
            percentChange = 100;
        }

        Map<String, Object> response = new HashMap<>();
        response.put("labels", List.of("Week 1", "Week 2", "Week 3", "Week 4"));
        response.put("data", List.of(counts[0], counts[1], counts[2], counts[3]));
        response.put("weeklyEngagementData", weeklyData);
        response.put("percentChange", Math.round(percentChange));

        return ResponseEntity.ok(response);
    }
}
