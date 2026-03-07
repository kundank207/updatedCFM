package com.mitmeerut.CFM_Portal.Controller;

import com.mitmeerut.CFM_Portal.Model.*;
import com.mitmeerut.CFM_Portal.Repository.CourseFileRepository;
import com.mitmeerut.CFM_Portal.Service.HeadingService;
import com.mitmeerut.CFM_Portal.Service.DocumentService;
import com.mitmeerut.CFM_Portal.security.user.CustomUserDetails;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.*;

/**
 * Controller for review operations accessible by Subject Head and HOD
 */
@RestController
@RequestMapping("/api/review")
@CrossOrigin(origins = { "http://localhost:5000", "http://localhost:5173" }, allowCredentials = "true")
@PreAuthorize("hasAnyRole('HOD', 'SUBJECTHEAD')")
public class ReviewController {

    private final CourseFileRepository courseFileRepository;
    private final HeadingService headingService;
    private final DocumentService documentService;
    private final com.mitmeerut.CFM_Portal.Service.CourseFileService courseFileService;

    public ReviewController(CourseFileRepository courseFileRepository,
            HeadingService headingService,
            DocumentService documentService,
            com.mitmeerut.CFM_Portal.Service.CourseFileService courseFileService) {
        this.courseFileRepository = courseFileRepository;
        this.headingService = headingService;
        this.documentService = documentService;
        this.courseFileService = courseFileService;
    }

    /**
     * Get course file details for review
     */
    @GetMapping("/course-file/{id}")
    public ResponseEntity<Map<String, Object>> getCourseFileDetails(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal CustomUserDetails user) {

        CourseFile courseFile = courseFileRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Course file not found"));

        Map<String, Object> response = new HashMap<>();
        response.put("id", courseFile.getId());

        // Map status for frontend (keeping it simple and aligned with enum)
        String statusStr = courseFile.getStatus().name();
        if (courseFile.getStatus() == ApprovalStatus.SUBMITTED) {
            statusStr = "SUBMITTED";
        } else if (courseFile.getStatus() == ApprovalStatus.UNDER_REVIEW_HOD) {
            statusStr = "UNDER_REVIEW_HOD";
        } else if (courseFile.getStatus() == ApprovalStatus.REJECTED) {
            statusStr = "REJECTED";
        } else if (courseFile.getStatus() == ApprovalStatus.APPROVED) {
            statusStr = "APPROVED";
        } else if (courseFile.getStatus() == ApprovalStatus.FINAL_APPROVED) {
            statusStr = "FINAL_APPROVED";
        }

        response.put("status", statusStr);

        if (courseFile.getCourse() != null) {
            response.put("courseCode", courseFile.getCourse().getCode());
            response.put("courseTitle", courseFile.getCourse().getTitle());
            Map<String, Object> courseMap = new HashMap<>();
            courseMap.put("id", courseFile.getCourse().getId());
            courseMap.put("code", courseFile.getCourse().getCode());
            courseMap.put("title", courseFile.getCourse().getTitle());
            response.put("course", courseMap);
        }

        if (courseFile.getCreatedBy() != null) {
            response.put("teacherName", courseFile.getCreatedBy().getName());
            Map<String, Object> teacherMap = new HashMap<>();
            teacherMap.put("id", courseFile.getCreatedBy().getId());
            teacherMap.put("name", courseFile.getCreatedBy().getName());
            response.put("createdBy", teacherMap);
        }

        response.put("academicYear", courseFile.getAcademicYear());
        response.put("section", courseFile.getSection());
        response.put("revisionNumber", courseFile.getRevisionNumber());
        response.put("submittedDate", courseFile.getCreatedAt());
        response.put("createdAt", courseFile.getCreatedAt());

        return ResponseEntity.ok(response);
    }

    /**
     * Get heading tree structure for a course file (for review purposes)
     */
    @GetMapping("/course-file/{courseFileId}/tree")
    public ResponseEntity<List<Map<String, Object>>> getTreeStructure(
            @PathVariable("courseFileId") Long courseFileId,
            @AuthenticationPrincipal CustomUserDetails user) {

        List<Heading> rootHeadings = headingService.getHeadingsByCourseFile(courseFileId);
        List<Map<String, Object>> tree = new ArrayList<>();

        String role = user.getRole() != null ? user.getRole().name() : "TEACHER";
        for (Heading heading : rootHeadings) {
            tree.add(buildTreeNode(heading, role));
        }

        return ResponseEntity.ok(tree);
    }

    private Map<String, Object> buildTreeNode(Heading heading, String role) {
        Map<String, Object> node = new HashMap<>();
        node.put("id", heading.getId());
        node.put("title", heading.getTitle());
        node.put("orderIndex", heading.getOrderIndex());
        node.put("courseFileId", heading.getCourseFile() != null ? heading.getCourseFile().getId() : null);
        node.put("parentHeadingId", heading.getParentHeading() != null ? heading.getParentHeading().getId() : null);
        node.put("createdAt", heading.getCreatedAt());

        // Get children
        List<Heading> children = headingService.getChildHeadings(heading.getId());
        List<Map<String, Object>> childNodes = new ArrayList<>();
        for (Heading child : children) {
            childNodes.add(buildTreeNode(child, role));
        }
        node.put("children", childNodes);

        // Get documents with role filtering
        List<Document> documents = documentService.getDocumentsByHeadingAndRole(heading.getId(), role);
        List<Map<String, Object>> docList = new ArrayList<>();
        for (Document doc : documents) {
            Map<String, Object> docMap = new HashMap<>();
            docMap.put("id", doc.getId());
            docMap.put("fileName", doc.getFileName());
            docMap.put("filePath", doc.getFilePath());
            docMap.put("fileSize", doc.getFileSize());
            docMap.put("uploadedAt", doc.getUploadedAt());
            docMap.put("type", doc.getType());
            docMap.put("status", doc.getStatus());
            docMap.put("versionNo", doc.getVersionNo());
            docMap.put("submittedAt", doc.getSubmittedAt());
            docMap.put("reviewDeadline", doc.getReviewDeadline());
            docMap.put("reviewedAt", doc.getReviewedAt());
            docMap.put("isActive", doc.getIsActive());
            if (doc.getReviewedBy() != null) {
                docMap.put("reviewedByName", doc.getReviewedBy().getName());
            }
            docList.add(docMap);
        }
        node.put("documents", docList);

        return node;
    }

    @PostMapping("/course-file/{id}/submit")
    public ResponseEntity<CourseFile> submitCourseFile(@PathVariable("id") Long id) {
        return ResponseEntity.ok(courseFileService.submitFile(id));
    }

    @PostMapping("/course-file/{id}/approve/subject-head")
    public ResponseEntity<CourseFile> approveBySubjectHead(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal CustomUserDetails user) {
        return ResponseEntity.ok(courseFileService.approveFile(id, user.getTeacher().getId()));
    }

    @PostMapping("/course-file/{id}/approve/hod")
    public ResponseEntity<CourseFile> approveByHod(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal CustomUserDetails user) {
        return ResponseEntity.ok(courseFileService.approveFile(id, user.getTeacher().getId()));
    }

    @PostMapping("/course-file/{id}/reject")
    public ResponseEntity<CourseFile> rejectCourseFile(
            @PathVariable("id") Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal CustomUserDetails user) {
        String reason = body.get("reason");
        String role = user.getAuthorities().stream()
                .map(a -> a.getAuthority().replace("ROLE_", ""))
                .filter(r -> r.equals("HOD") || r.equals("SUBJECTHEAD") || r.equals("SUBJECT_HEAD"))
                .findFirst()
                .orElse("TEACHER");
        return ResponseEntity.ok(courseFileService.rejectFile(id, reason, role, user.getTeacher().getId()));
    }
}
