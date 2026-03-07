package com.mitmeerut.CFM_Portal.Service;

import com.mitmeerut.CFM_Portal.Model.*;
import com.mitmeerut.CFM_Portal.Repository.CourseFileRepository;
import com.mitmeerut.CFM_Portal.Repository.CourseTeacherRepository;
import com.mitmeerut.CFM_Portal.Repository.HeadingRepository;
import com.mitmeerut.CFM_Portal.Repository.DocumentRepository;
import com.mitmeerut.CFM_Portal.security.user.CustomUserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
@Transactional(readOnly = true)
public class CourseArchiveServiceImpl implements CourseArchiveService {

    private final CourseFileRepository courseFileRepo;
    private final HeadingRepository headingRepo;
    private final DocumentRepository documentRepo;
    private final CourseTeacherRepository courseTeacherRepo;
    private final ActivityLogService activityLogService;

    public CourseArchiveServiceImpl(CourseFileRepository courseFileRepo,
            HeadingRepository headingRepo,
            DocumentRepository documentRepo,
            CourseTeacherRepository courseTeacherRepo,
            ActivityLogService activityLogService) {
        this.courseFileRepo = courseFileRepo;
        this.headingRepo = headingRepo;
        this.documentRepo = documentRepo;
        this.courseTeacherRepo = courseTeacherRepo;
        this.activityLogService = activityLogService;
    }

    @Override
    public void validateAccess(Long courseFileId, CustomUserDetails user) {
        CourseFile cf = courseFileRepo.findById(courseFileId)
                .orElseThrow(() -> new RuntimeException("Course file not found"));
        validateAccessEntity(cf, user);
    }

    @Override
    @Transactional
    public void downloadArchive(Long courseFileId, CustomUserDetails user, OutputStream outputStream)
            throws IOException {
        CourseFile cf = courseFileRepo.findById(courseFileId)
                .orElseThrow(() -> new RuntimeException("Course file not found"));

        // No need to validate here, controller already called validateAccess()

        // Log the download
        String courseSummary = (cf.getCourse() != null) ? (cf.getCourse().getCode() + " - " + cf.getCourse().getTitle())
                : "Course Portfolio";
        activityLogService.logAction(user.getTeacher(), "DOWNLOAD_ARCHIVE", "CourseFile", cf.getId(),
                "Archive generated for " + courseSummary);

        try (ZipOutputStream zos = new ZipOutputStream(outputStream)) {
            // 1. Generate Metadata / HTML files
            generateIndexHtml(cf, zos);
            generateCss(zos);

            // 2. Add Documents
            List<Heading> rootHeadings = headingRepo
                    .findByCourseFileIdAndParentHeadingIsNullOrderByOrderIndexAsc(courseFileId);
            for (Heading heading : rootHeadings) {
                traverseAndAddFiles(heading, "", zos);
            }
        }
    }

    private void validateAccessEntity(CourseFile cf, CustomUserDetails user) {
        if (user.getTeacher() == null) {
            throw new RuntimeException("403 Forbidden: No teacher profile associated with this user.");
        }

        Long teacherId = user.getTeacher().getId();
        User.userRole role = user.getRole();
        boolean hasSHAuthority = user.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_SUBJECTHEAD")
                        || a.getAuthority().equals("ROLE_SUBJECT_HEAD"));

        System.out.println("DEBUG ARCHIVE ACCESS: Processing File ID=" + cf.getId() + ", User Role=" + role
                + ", HasSHAuth=" + hasSHAuthority + ", TeacherID=" + teacherId);

        // 1. Creator ALWAYS has access (Teacher/SH/HOD who created it)
        if (cf.getCreatedBy() != null) {
            System.out.println("DEBUG ARCHIVE ACCESS: Comparing CreatorID=" + cf.getCreatedBy().getId()
                    + " with TeacherID=" + teacherId);
            if (cf.getCreatedBy().getId().equals(teacherId)) {
                System.out.println("DEBUG ARCHIVE ACCESS: ACCESS GRANTED (CREATOR)");
                return;
            }
        }

        // 2. Assigned Instructor ALWAYS has access (Checking CourseTeacher assignment)
        if (cf.getCourse() != null) {
            boolean isAssigned = courseTeacherRepo.existsByCourseIdAndTeacherIdAndAcademicYearAndSection(
                    cf.getCourse().getId(), teacherId, cf.getAcademicYear(), cf.getSection());

            System.out.println("DEBUG ARCHIVE ACCESS: Assigned Check for Course=" + cf.getCourse().getId() +
                    ", Year=" + cf.getAcademicYear() + ", Section=" + cf.getSection() +
                    ", Result=" + isAssigned);

            if (isAssigned) {
                System.out.println("DEBUG ARCHIVE ACCESS: ACCESS GRANTED (ASSIGNED INSTRUCTOR)");
                return;
            }
        }

        // 3. Subject Head Check (Independent of global role, based on assignment)
        if (cf.getCourse() != null) {
            boolean isSHAssignment = courseTeacherRepo.findByCourseIdAndIsSubjectHeadTrue(cf.getCourse().getId())
                    .stream()
                    .anyMatch(ct -> {
                        if (ct.getTeacher() == null || !ct.getTeacher().getId().equals(teacherId))
                            return false;

                        String ctYear = (ct.getAcademicYear() != null) ? ct.getAcademicYear().trim() : "";
                        String cfYear = (cf.getAcademicYear() != null) ? cf.getAcademicYear().trim() : "";

                        if (ctYear.isEmpty() || cfYear.isEmpty())
                            return false;

                        // Basic fuzzy year match
                        return ctYear.equals(cfYear) ||
                                (ctYear.length() >= 4 && cfYear.length() >= 4 &&
                                        ctYear.substring(0, 4).equals(cfYear.substring(0, 4)));
                    });

            if (isSHAssignment) {
                if (cf.getStatus() == ApprovalStatus.DRAFT) {
                    throw new RuntimeException(
                            "403 Forbidden: Subject Heads can only download submitted or finalized portfolios.");
                }
                System.out.println("DEBUG ARCHIVE ACCESS: ACCESS GRANTED (SUBJECT HEAD BY ASSIGNMENT)");
                return;
            }
        }

        // 4. HOD Check
        if (role == User.userRole.HOD) {
            try {
                if (cf.getCourse() != null && cf.getCourse().getProgram() != null &&
                        cf.getCourse().getProgram().getDepartment() != null &&
                        cf.getCourse().getProgram().getDepartment().getId().equals(user.getDepartmentId())) {

                    if (cf.getStatus() == ApprovalStatus.APPROVED || cf.getStatus() == ApprovalStatus.ARCHIVED) {
                        System.out.println("DEBUG ARCHIVE ACCESS: ACCESS GRANTED (HOD FINALIZED)");
                        return;
                    } else {
                        throw new RuntimeException(
                                "403 Forbidden: HODs can only download finalized course files (Status: "
                                        + cf.getStatus() + ")");
                    }
                }
            } catch (Exception e) {
                if (e.getMessage() != null && e.getMessage().contains("403"))
                    throw (RuntimeException) e;
                System.err.println("HOD Access Check error: " + e.getMessage());
            }
            throw new RuntimeException("403 Forbidden: You can only download portfolios from your own department.");

        } else if (role == User.userRole.SUBJECTHEAD || hasSHAuthority) {
            // Global Role Fallback - If they have the role but the specific assignment
            // check above failed
            throw new RuntimeException(
                    "403 Forbidden: You are not assigned as Subject Head for this course in " + cf.getAcademicYear());

        } else {
            System.out.println("DEBUG ARCHIVE ACCESS: ACCESS DENIED (No condition met)");
            throw new RuntimeException("403 Forbidden: You do not have permission to download this archive folder.");
        }
    }

    private void traverseAndAddFiles(Heading heading, String pathPrefix, ZipOutputStream zos) throws IOException {
        String sanitizedTitle = sanitize(heading.getTitle());
        String currentPath = pathPrefix + sanitizedTitle + "/";

        // Add documents in this heading
        List<Document> docs = documentRepo.findByHeading_IdAndIsActiveTrue(heading.getId());
        for (Document doc : docs) {
            String filePathString = doc.getFilePath();
            if (filePathString != null) {
                Path path = Paths.get(filePathString);
                if (Files.exists(path)) {
                    String zipEntryPath = currentPath + doc.getFileName();
                    zos.putNextEntry(new ZipEntry(zipEntryPath));
                    try (InputStream fis = Files.newInputStream(path)) {
                        fis.transferTo(zos);
                    }
                    zos.closeEntry();
                }
            }
        }

        // Recursive call for sub-headings
        List<Heading> children = headingRepo.findByParentHeadingIdOrderByOrderIndexAsc(heading.getId());
        for (Heading child : children) {
            traverseAndAddFiles(child, currentPath, zos);
        }
    }

    private void generateIndexHtml(CourseFile cf, ZipOutputStream zos) throws IOException {
        StringBuilder html = new StringBuilder();
        html.append("<!DOCTYPE html><html><head><meta charset='UTF-8'><title>Course Portfolio</title>");
        html.append("<link rel='stylesheet' href='assets/style.css'>");
        html.append(
                "<link rel='stylesheet' href='https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css'>");
        html.append("</head><body>");

        // 1. Sidebar Nav
        html.append("<div class='sidebar'>");
        html.append("<div class='close-btn'><i class='fas fa-times'></i> Close View</div>");
        List<Heading> rootHeadingsSide = headingRepo
                .findByCourseFileIdAndParentHeadingIsNullOrderByOrderIndexAsc(cf.getId());
        int counter = 1;
        for (Heading h : rootHeadingsSide) {
            html.append("<div class='side-link'>").append(counter++).append(". ").append(h.getTitle()).append("</div>");
        }
        html.append("</div>");

        // 2. Main Content
        html.append("<div class='main-content'>");
        html.append("<div class='page-header'>");
        html.append("<h1>Course File</h1>");
        String courseTitle = (cf.getCourse() != null) ? cf.getCourse().getTitle() : "N/A";
        String courseCode = (cf.getCourse() != null) ? cf.getCourse().getCode() : "N/A";
        html.append("<p class='course-info'>Course Name: ").append(courseCode).append(" - ").append(courseTitle)
                .append("</p>");
        html.append("<p class='course-info'>Course Code: ").append(courseCode).append("</p>");
        html.append("</div>");

        List<Heading> rootHeadingsMain = headingRepo
                .findByCourseFileIdAndParentHeadingIsNullOrderByOrderIndexAsc(cf.getId());
        int mainCounter = 1;
        for (Heading h : rootHeadingsMain) {
            buildHtmlTree(h, html, "", mainCounter++ + ".");
        }

        html.append("</div>"); // end main-content
        html.append("</body></html>");

        zos.putNextEntry(new ZipEntry("index.html"));
        zos.write(html.toString().getBytes());
        zos.closeEntry();
    }

    private void buildHtmlTree(Heading heading, StringBuilder html, String pathPrefix, String numberPrefix) {
        String sanitizedTitle = sanitize(heading.getTitle());
        String currentPath = pathPrefix + sanitizedTitle + "/";

        html.append("<div class='heading-row'>");
        html.append("<h2 class='unit-title'>").append(numberPrefix).append(" ").append(heading.getTitle())
                .append("</h2>");

        List<Document> docs = documentRepo.findByHeading_IdAndIsActiveTrue(heading.getId());
        for (Document doc : docs) {
            html.append("<div class='doc-card'>");
            html.append("<div class='doc-name'><i class='fas fa-file-pdf'></i> ").append(doc.getFileName())
                    .append("</div>");
            html.append("<div class='doc-actions'>");
            html.append("<a href='").append(currentPath).append(doc.getFileName())
                    .append("' target='_blank' class='btn btn-open'><i class='fas fa-external-link-alt'></i> Open</a>");
            html.append("<a href='").append(currentPath).append(doc.getFileName())
                    .append("' download class='btn btn-download'><i class='fas fa-download'></i> Download</a>");
            html.append("</div></div>");
        }

        List<Heading> children = headingRepo.findByParentHeadingIdOrderByOrderIndexAsc(heading.getId());
        int subCounter = 1;
        for (Heading child : children) {
            buildHtmlTree(child, html, currentPath, numberPrefix.replace(".", "") + "." + subCounter++ + ".");
        }
        html.append("</div>");
    }

    private void generateCss(ZipOutputStream zos) throws IOException {
        String css = "body { font-family: 'Segoe UI', system-ui, sans-serif; background: #fff; color: #333; margin: 0; display: flex; }\n"
                +
                ".sidebar { width: 260px; height: 100vh; background: #2c3e50; color: #ecf0f1; position: fixed; border-right: 1px solid #ddd; }\n"
                +
                ".close-btn { padding: 20px; font-size: 14px; border-bottom: 1px solid #34495e; cursor: pointer; text-transform: uppercase; }\n"
                +
                ".side-link { padding: 15px 20px; font-size: 18px; border-bottom: 1px solid #34495e; transition: background 0.2s; cursor: pointer; }\n"
                +
                ".side-link:hover { background: #34495e; }\n" +
                ".main-content { margin-left: 260px; flex: 1; padding: 40px; }\n" +
                ".page-header { border-bottom: 1px solid #ddd; margin-bottom: 30px; padding-bottom: 10px; }\n" +
                "h1 { color: #2980b9; margin: 0 0 20px; font-weight: normal; }\n" +
                ".course-info { color: #3498db; margin: 5px 0; font-size: 16px; }\n" +
                ".heading-row { margin-bottom: 40px; }\n" +
                ".unit-title { font-size: 24px; color: #333; border-bottom: 1px solid #eee; padding-bottom: 10px; margin: 30px 0 15px; }\n"
                +
                ".doc-card { display: flex; align-items: center; justify-content: space-between; background: #fff; border: 1.5px solid #3498db; border-radius: 8px; padding: 12px 20px; margin-bottom: 15px; max-width: 600px; }\n"
                +
                ".doc-name { display: flex; align-items: center; gap: 10px; color: #2c3e50; font-weight: 500; }\n" +
                ".doc-name i { color: #3498db; }\n" +
                ".doc-actions { display: flex; gap: 10px; }\n" +
                ".btn { padding: 6px 15px; border-radius: 4px; font-size: 14px; text-decoration: none; display: flex; align-items: center; gap: 6px; font-weight: 600; cursor: pointer; }\n"
                +
                ".btn-open { background: #3498db; color: white; }\n" +
                ".btn-download { background: #27ae60; color: white; }\n" +
                ".btn:hover { opacity: 0.9; }";

        zos.putNextEntry(new ZipEntry("assets/style.css"));
        zos.write(css.getBytes());
        zos.closeEntry();
    }

    private String sanitize(String name) {
        if (name == null)
            return "unknown";
        return name.replaceAll("[^a-zA-Z0-9._-]", "_");
    }
}
