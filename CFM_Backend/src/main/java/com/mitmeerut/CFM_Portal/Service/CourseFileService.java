package com.mitmeerut.CFM_Portal.Service;

import com.mitmeerut.CFM_Portal.Model.CourseFile;
import com.mitmeerut.CFM_Portal.security.user.CustomUserDetails;

import java.util.List;
import java.util.Optional;

public interface CourseFileService {

    CourseFile createCourseFile(com.mitmeerut.CFM_Portal.dto.CreateCourseFileRequest request, CustomUserDetails user);

    List<CourseFile> getCourseFilesByTeacher(Long teacherId);

    void deleteCourseFile(Long id);

    // Approval Workflow
    CourseFile submitFile(Long fileId);

    CourseFile approveBySubjectHead(Long fileId, Long subjectHeadId);

    CourseFile approveByHod(Long fileId, Long hodId);

    CourseFile rejectFile(Long fileId, String reason);
}
