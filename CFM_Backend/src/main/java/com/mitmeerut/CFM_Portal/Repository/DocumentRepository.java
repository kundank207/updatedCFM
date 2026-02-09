package com.mitmeerut.CFM_Portal.Repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;
import com.mitmeerut.CFM_Portal.Model.Document;
import com.mitmeerut.CFM_Portal.Model.Heading;

@Repository
public interface DocumentRepository extends JpaRepository<Document, Long> {
  // List<Document> findByHeading(Heading heading);

  List<Document> findByHeading_Id(Long headingId);

  boolean existsByHeading(Heading heading);

  @Query("SELECT COALESCE(SUM(d.fileSize), 0) FROM Document d")
  Long getTotalStorageUsed();

  @Query("SELECT COUNT(d) FROM Document d WHERE d.uploadedBy.department.id = :deptId AND d.uploadedAt >= :start AND d.uploadedAt <= :end")
  long countByDepartmentAndInterval(Long deptId, java.time.LocalDateTime start, java.time.LocalDateTime end);
}
