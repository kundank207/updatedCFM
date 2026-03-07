package com.mitmeerut.CFM_Portal.Service;

import com.mitmeerut.CFM_Portal.Model.*;
import com.mitmeerut.CFM_Portal.Repository.*;
import jakarta.annotation.PostConstruct;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class DocumentServiceImpl implements DocumentService {

    private final DocumentRepository documentRepo;
    private final HeadingRepository headingRepo;
    private final TeacherRepository teacherRepo;
    private final ChangeLogService changeLogService;

    @Value("${file.upload.base-path:storage}")
    private String baseUploadPath;

    @Autowired
    public DocumentServiceImpl(DocumentRepository documentRepo, HeadingRepository headingRepo,
            TeacherRepository teacherRepo, ChangeLogService changeLogService) {
        this.documentRepo = documentRepo;
        this.headingRepo = headingRepo;
        this.teacherRepo = teacherRepo;
        this.changeLogService = changeLogService;
    }

    @PostConstruct
    public void migrateExistingDocuments() {
        List<Document> documents = documentRepo.findAll();
        for (Document doc : documents) {
            boolean docChanged = false;
            if (doc.getStatus() == null) {
                doc.setStatus(DocumentStatus.DRAFT);
                docChanged = true;
            }
            if (doc.getIsActive() == null) {
                doc.setIsActive(true);
                docChanged = true;
            }
            if (doc.getVersionNo() == null) {
                doc.setVersionNo(1);
                docChanged = true;
            }
            if (docChanged) {
                documentRepo.save(doc);
            }
        }
    }

    @Override
    public Document uploadDocument(Long headingId, MultipartFile file, Long teacherId, String courseCode) {
        Heading heading = headingRepo.findById(headingId)
                .orElseThrow(() -> new RuntimeException("Heading not found"));

        if (heading.getCourseFile() != null) {
            validateEditableStatus(heading.getCourseFile());
        }

        Teacher teacher = teacherRepo.findById(teacherId)
                .orElseThrow(() -> new RuntimeException("Teacher not found"));

        // Build storage path
        String sanitizedHeadingTitle = sanitizeFileName(heading.getTitle());
        String storagePath = String.format("%s/teachers/%d/%s/%s/",
                baseUploadPath, teacherId, courseCode, sanitizedHeadingTitle);

        Path dirPath = Paths.get(storagePath);
        try {
            Files.createDirectories(dirPath);
        } catch (IOException e) {
            throw new RuntimeException("Failed to create storage directory");
        }

        String originalFileName = file.getOriginalFilename();
        String uniqueFileName = System.currentTimeMillis() + "_" + sanitizeFileName(originalFileName);
        Path filePath = dirPath.resolve(uniqueFileName);

        try {
            Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new RuntimeException("Failed to save file");
        }

        // Professional Workflow: Initial state is DRAFT
        Document document = new Document();
        document.setHeading(heading);
        document.setUploadedBy(teacher);
        document.setFileName(originalFileName);
        document.setFilePath(filePath.toString());
        document.setType(file.getContentType());
        document.setFileSize(file.getSize());
        document.setUploadedAt(LocalDateTime.now());
        document.setStatus(DocumentStatus.DRAFT);
        document.setVersionNo(1);
        document.setIsActive(true);

        Document saved = documentRepo.save(document);

        // Log the change
        changeLogService.logChange(heading.getCourseFile(), teacher, "Added", heading.getTitle(),
                "Uploaded document: " + originalFileName);

        return saved;
    }

    @Override
    public void submitForReview(Long documentId) {
        Document doc = getDocumentById(documentId);
        if (doc.getStatus() != DocumentStatus.DRAFT && doc.getStatus() != DocumentStatus.CHANGES_REQUESTED) {
            throw new RuntimeException("Document is already in " + doc.getStatus() + " state.");
        }

        doc.setStatus(DocumentStatus.PENDING_REVIEW);
        doc.setSubmittedAt(LocalDateTime.now());
        doc.setReviewDeadline(LocalDateTime.now().plusHours(48)); // Auto-approve after 48h
        documentRepo.save(doc);
    }

    @Override
    public void approveDocument(Long documentId, Long reviewerId) {
        Document doc = getDocumentById(documentId);
        Teacher reviewer = teacherRepo.findById(reviewerId)
                .orElseThrow(() -> new RuntimeException("Reviewer not found"));

        doc.setStatus(DocumentStatus.APPROVED);
        doc.setReviewedAt(LocalDateTime.now());
        doc.setReviewedBy(reviewer);
        documentRepo.save(doc);
    }

    @Override
    public void requestChanges(Long documentId, Long reviewerId) {
        Document doc = getDocumentById(documentId);
        Teacher reviewer = teacherRepo.findById(reviewerId)
                .orElseThrow(() -> new RuntimeException("Reviewer not found"));

        doc.setStatus(DocumentStatus.CHANGES_REQUESTED);
        doc.setIsActive(false); // Soft delete for current view, needs re-upload/fix
        doc.setReviewedAt(LocalDateTime.now());
        doc.setReviewedBy(reviewer);
        documentRepo.save(doc);
    }

    @Override
    public void rejectDocument(Long documentId, Long reviewerId) {
        Document doc = getDocumentById(documentId);
        Teacher reviewer = teacherRepo.findById(reviewerId)
                .orElseThrow(() -> new RuntimeException("Reviewer not found"));

        doc.setStatus(DocumentStatus.REJECTED);
        doc.setIsActive(false); // Professional soft delete
        doc.setReviewedAt(LocalDateTime.now());
        doc.setReviewedBy(reviewer);
        documentRepo.save(doc);
    }

    @Override
    public List<Document> getDocumentsByHeadingAndRole(Long headingId, String role) {
        switch (role.toUpperCase()) {
            case "TEACHER":
                // Teacher sees only active versions in the current professional tree
                return documentRepo.findByHeading_IdAndIsActiveTrue(headingId);
            case "SUBJECTHEAD":
                // Subject Head reviews pending items and sees what they already approved
                return documentRepo.findByHeading_IdAndStatusInAndIsActiveTrue(headingId,
                        List.of(DocumentStatus.PENDING_REVIEW, DocumentStatus.APPROVED));
            case "HOD":
                // HOD sees pending and approved final versions
                return documentRepo.findByHeading_IdAndStatusInAndIsActiveTrue(headingId,
                        List.of(DocumentStatus.PENDING_REVIEW, DocumentStatus.APPROVED));
            default:
                return documentRepo.findByHeading_IdAndIsActiveTrue(headingId);
        }
    }

    @Override
    public void processAutoApprovals() {
        LocalDateTime now = LocalDateTime.now();
        List<Document> pendingAutoApproval = documentRepo.findByStatusAndReviewDeadlineBefore(
                DocumentStatus.PENDING_REVIEW, now);

        for (Document doc : pendingAutoApproval) {
            doc.setStatus(DocumentStatus.APPROVED);
            doc.setReviewedAt(now);
            // reviewedBy remains null as it was system-approved
            documentRepo.save(doc);
        }
    }

    @Override
    public void deleteDocument(Long id, Long teacherId) {
        Document document = getDocumentById(id);

        if (document.getHeading() != null && document.getHeading().getCourseFile() != null) {
            validateEditableStatus(document.getHeading().getCourseFile());
        }

        Teacher teacher = teacherRepo.findById(teacherId)
                .orElseThrow(() -> new RuntimeException("Teacher not found"));

        // Professional requirement: Use soft delete via isActive flag
        document.setIsActive(false);
        documentRepo.save(document);

        // Log the change
        changeLogService.logChange(document.getHeading().getCourseFile(), teacher, "Removed",
                document.getHeading().getTitle(), "Removed document: " + document.getFileName());
    }

    private void validateEditableStatus(CourseFile cf) {
        ApprovalStatus status = cf.getStatus();
        if (status == ApprovalStatus.FINAL_APPROVED) {
            throw new RuntimeException(
                    "This course file is already approved and cannot be edited. Please create a new version.");
        }
        if (status == ApprovalStatus.SUBMITTED ||
                status == ApprovalStatus.UNDER_REVIEW_HOD ||
                status == ApprovalStatus.APPROVED) {
            throw new RuntimeException("Changes are not allowed because the course file is currently " + status);
        }
    }

    @Override
    public List<Document> getDocumentsByHeading(Long headingId) {
        return documentRepo.findByHeading_IdAndIsActiveTrue(headingId);
    }

    @Override
    public Document getDocumentById(Long id) {
        return documentRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Document not found"));
    }

    @Override
    public List<Document> getDocumentsByCourseFile(Long courseFileId) {
        return documentRepo.findByHeading_CourseFile_Id(courseFileId);
    }

    private String sanitizeFileName(String fileName) {
        if (fileName == null)
            return "unnamed";
        return fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

}
