package com.mitmeerut.CFM_Portal.Controller;

import com.mitmeerut.CFM_Portal.Model.CourseTeacher;
import com.mitmeerut.CFM_Portal.Service.CourseTeacherService;
import com.mitmeerut.CFM_Portal.dto.AssignCourseDTO;
import com.mitmeerut.CFM_Portal.security.user.CustomUserDetails;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/hod")
@CrossOrigin(origins = { "http://localhost:5000", "http://localhost:5173" }, allowCredentials = "true")
public class HodCourseAssignController {

    private CourseTeacherService courseTeacherService;

    @Autowired
    public HodCourseAssignController(CourseTeacherService courseTeacherService) {
        this.courseTeacherService = courseTeacherService;
    }

    @PostMapping("/assign-course")
    @PreAuthorize("hasRole('HOD') or hasAuthority('MANAGE_DEPT')")
    public void assignCourse(@RequestBody AssignCourseDTO dto, @AuthenticationPrincipal CustomUserDetails user) {
        System.out.println("DEBUG: Request received at /assign-course");
        System.out.println("DEBUG: DTO: " + dto);
        System.out.println("DEBUG: User: " + user.getUsername() + ", Role: " + user.getRole());
        try {
            courseTeacherService.assignCourse(dto, user);
            System.out.println("DEBUG: Service completed successfully");
        } catch (Exception e) {
            System.out.println("DEBUG: Service failed: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

    @GetMapping("/course-assignments")
    @PreAuthorize("hasRole('HOD') or hasAuthority('MANAGE_DEPT')")
    public ResponseEntity<List<Map<String, Object>>> getCourseAssignments(
            @AuthenticationPrincipal CustomUserDetails user) {
        List<CourseTeacher> assignments = courseTeacherService.getAllAssignmentsForDepartment(user);

        // Return flat list of individual assignments for easier edit/delete
        List<Map<String, Object>> result = assignments.stream()
                .map(ct -> {
                    Map<String, Object> item = new HashMap<>();
                    item.put("id", ct.getId());
                    item.put("courseId", ct.getCourse().getId());
                    item.put("courseCode", ct.getCourse().getCode());
                    item.put("courseTitle", ct.getCourse().getTitle());
                    item.put("teacherId", ct.getTeacher().getId());
                    item.put("teacherName", ct.getTeacher().getName());
                    item.put("section", ct.getSection());
                    item.put("academicYear", ct.getAcademicYear());
                    item.put("isSubjectHead", ct.getIsSubjectHead() != null ? ct.getIsSubjectHead() : false);
                    return item;
                })
                .collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    @PutMapping("/course-assignments/{id}")
    @PreAuthorize("hasRole('HOD') or hasAuthority('MANAGE_DEPT')")
    public ResponseEntity<?> updateAssignment(
            @PathVariable("id") Long id,
            @RequestBody AssignCourseDTO dto,
            @AuthenticationPrincipal CustomUserDetails user) {
        try {
            courseTeacherService.updateAssignment(id, dto, user);
            Map<String, String> response = new HashMap<>();
            response.put("message", "Assignment updated successfully");
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            Map<String, String> response = new HashMap<>();
            response.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(response);
        }
    }

    @DeleteMapping("/course-assignments/{id}")
    @PreAuthorize("hasRole('HOD') or hasAuthority('MANAGE_DEPT')")
    public ResponseEntity<?> deleteAssignment(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal CustomUserDetails user) {
        try {
            courseTeacherService.deleteAssignment(id, user);
            Map<String, String> response = new HashMap<>();
            response.put("message", "Assignment deleted successfully");
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            Map<String, String> response = new HashMap<>();
            response.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(response);
        }
    }

}