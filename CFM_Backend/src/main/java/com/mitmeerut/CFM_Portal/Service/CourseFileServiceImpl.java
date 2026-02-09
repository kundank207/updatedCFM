package com.mitmeerut.CFM_Portal.Service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mitmeerut.CFM_Portal.Model.*;
import com.mitmeerut.CFM_Portal.Repository.*;
import com.mitmeerut.CFM_Portal.security.user.CustomUserDetails;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class CourseFileServiceImpl implements CourseFileService {

    private final CourseFileRepository courseFileRepo;
    private final HeadingRepository headingRepo;
    private final CourseRepository courseRepo;
    private final TemplateRepository templateRepo;
    private final HeadingService headingService;
    private final CourseTeacherRepository courseTeacherRepo;
    private final TeacherRepository teacherRepo;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private NotificationRepository notificationRepository;

    private final ObjectMapper mapper = new ObjectMapper();

    @Autowired
    public CourseFileServiceImpl(CourseFileRepository courseFileRepo,
            HeadingRepository headingRepo,
            CourseRepository courseRepo,
            TemplateRepository templateRepo,
            HeadingService headingService,
            CourseTeacherRepository courseTeacherRepo,
            TeacherRepository teacherRepo) {
        this.courseFileRepo = courseFileRepo;
        this.headingRepo = headingRepo;
        this.courseRepo = courseRepo;
        this.templateRepo = templateRepo;
        this.headingService = headingService;
        this.courseTeacherRepo = courseTeacherRepo;
        this.teacherRepo = teacherRepo;
    }

    @Override
    public CourseFile createCourseFile(com.mitmeerut.CFM_Portal.dto.CreateCourseFileRequest request,
            CustomUserDetails user) {
        User.userRole role = user.getRole();
        if (role != User.userRole.TEACHER && role != User.userRole.HOD && role != User.userRole.SUBJECTHEAD) {
            throw new RuntimeException("Only Teacher, HOD, or Subject Head can create course file");
        }
        Teacher teacher = user.getTeacher();
        if (teacher == null || teacher.getDepartment() == null) {
            throw new RuntimeException("Teacher or Department missing");
        }
        Course course = courseRepo.findById(request.getCourseId())
                .orElseThrow(() -> new RuntimeException("course not found"));

        Template template = templateRepo.findById(request.getTemplateId())
                .orElseThrow(() -> new RuntimeException("Template not found"));

        CourseFile courseFile = new CourseFile();
        courseFile.setCourse(course);
        courseFile.setCreatedBy(teacher);
        courseFile.setAcademicYear(request.getAcademicYear());
        courseFile.setSection(request.getSection());
        courseFile.setStatus("DRAFT");
        courseFile.setCreatedAt(LocalDateTime.now());
        courseFile = courseFileRepo.save(courseFile);

        createRootHeadings(courseFile, template);
        return courseFile;
    }

    public void createRootHeadings(CourseFile courseFile, Template template) {
        try {
            com.fasterxml.jackson.databind.JsonNode root = mapper.readTree(template.getStructure());
            com.fasterxml.jackson.databind.JsonNode headings = root.get("headings");

            if (headings != null && headings.isArray()) {
                int order = 1;
                for (com.fasterxml.jackson.databind.JsonNode node : headings) {
                    String title = node.get("title").asText();

                    Heading heading = new Heading();
                    heading.setCourseFile(courseFile);
                    heading.setTitle(title);
                    heading.setParentHeading(null);
                    heading.setOrderIndex(order++);
                    heading.setCreatedAt(LocalDateTime.now());
                    headingRepo.save(heading);
                }
            }
        } catch (Exception e) {
            System.err.println("Error parsing template structure: " + e.getMessage());
        }
    }

    @Override
    public List<CourseFile> getCourseFilesByTeacher(Long teacherId) {
        return courseFileRepo.findByCreatedById(teacherId);
    }

    @Override
    public void deleteCourseFile(Long id) {
        CourseFile courseFile = courseFileRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Course File not found"));

        List<Heading> rootHeadings = headingRepo.findByCourseFileIdAndParentHeadingIsNull(courseFile.getId());
        for (Heading heading : rootHeadings) {
            headingService.deleteHeading(heading.getId());
        }
        courseFileRepo.delete(courseFile);
    }

    // --- Approval Workflow API Implementations ---

    @Override
    public CourseFile submitFile(Long fileId) {
        CourseFile file = courseFileRepo.findById(fileId)
                .orElseThrow(() -> new RuntimeException("File not found"));

        if (!"DRAFT".equals(file.getStatus()) && !"REJECTED".equals(file.getStatus())
                && !"RETURNED_BY_SUBJECT_HEAD".equals(file.getStatus())) {
            throw new IllegalStateException("File cannot be submitted from status: " + file.getStatus());
        }

        // Standardize on SUBMITTED for consistency with ApprovalController
        file.setStatus("SUBMITTED");
        return courseFileRepo.save(file);
    }

    @Override
    public CourseFile approveBySubjectHead(Long fileId, Long subjectHeadId) {
        CourseFile file = courseFileRepo.findById(fileId)
                .orElseThrow(() -> new RuntimeException("File not found"));

        // Allow both statuses for backward compatibility
        if (!"PENDING_SUBJECT_HEAD".equals(file.getStatus()) && !"SUBMITTED".equals(file.getStatus())) {
            throw new IllegalStateException(
                    "File is not pending Subject Head approval (Current Status: " + file.getStatus() + ")");
        }

        // Strict Check: Is this user the Subject Head for THIS course (ignoring
        // section)?
        Teacher subjectHead = teacherRepo.findById(subjectHeadId)
                .orElseThrow(() -> new RuntimeException("Subject Head Teacher not found"));

        // Use new repo method that ignores section
        List<CourseTeacher> assignments = courseTeacherRepo.findSubjectHeadByCourse(
                file.getCourse().getId(),
                file.getAcademicYear());

        boolean isAuthorized = assignments.stream()
                .anyMatch(ct -> ct.getTeacher().getId().equals(subjectHead.getId()));

        if (!isAuthorized) {
            throw new RuntimeException("Unauthorized: You are not the Subject Head for this course file");
        }

        file.setStatus("PENDING_HOD");
        // Also update status to verify "UNDER_REVIEW_HOD" used elsewhere?
        // ApprovalController uses "UNDER_REVIEW_HOD". CourseFileService uses
        // "PENDING_HOD".
        // Let's standardize on "UNDER_REVIEW_HOD" to match ApprovalController logic
        // which is newer.
        file.setStatus("UNDER_REVIEW_HOD");
        return courseFileRepo.save(file);
    }

    @Override
    public CourseFile approveByHod(Long fileId, Long hodId) {
        CourseFile file = courseFileRepo.findById(fileId)
                .orElseThrow(() -> new RuntimeException("File not found"));

        if (!"PENDING_HOD".equals(file.getStatus()) && !"UNDER_REVIEW_HOD".equals(file.getStatus())) {
            throw new IllegalStateException("File is not pending HOD approval");
        }

        Teacher hod = teacherRepo.findById(hodId)
                .orElseThrow(() -> new RuntimeException("HOD Teacher not found"));

        // Strict Check: Is this user the HOD of the file's department?
        // Path: File -> Course -> Program -> Department -> HOD (if stored) OR Hod ->
        // Dept
        // Assuming Teacher has Department link

        Department fileDept = file.getCourse().getProgram().getDepartment();
        Department hodDept = hod.getDepartment();

        if (hodDept == null || !hodDept.getId().equals(fileDept.getId())) {
            throw new RuntimeException("Unauthorized: You are not the HOD of this department");
        }
        // Double check using User Role if necessary, but Dept match is key.

        file.setStatus("APPROVED");
        CourseFile savedFile = courseFileRepo.save(file);

        // Notify Admins
        List<User> admins = userRepository.findByRole(User.userRole.ADMIN);
        for (User admin : admins) {
            Notification note = new Notification();
            note.setUser(admin);
            note.setType("COURSE_FILE_APPROVED");
            note.setPayload(
                    "{\"fileId\":" + savedFile.getId() + ", \"course\":\"" + savedFile.getCourse().getTitle() + "\"}");
            notificationRepository.save(note);
        }

        return savedFile;
    }

    @Override
    public CourseFile rejectFile(Long fileId, String reason) {
        CourseFile file = courseFileRepo.findById(fileId)
                .orElseThrow(() -> new RuntimeException("File not found"));

        file.setStatus("REJECTED");
        CourseFile savedFile = courseFileRepo.save(file);

        // Notify Admins
        List<User> admins = userRepository.findByRole(User.userRole.ADMIN);
        for (User admin : admins) {
            Notification note = new Notification();
            note.setUser(admin);
            note.setType("COURSE_FILE_REJECTED");
            note.setPayload("{\"fileId\":" + savedFile.getId() + ", \"reason\":\"" + reason + "\"}");
            notificationRepository.save(note);
        }

        return savedFile;
    }
}
