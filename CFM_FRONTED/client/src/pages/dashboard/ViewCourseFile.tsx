import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CourseFileTree, HeadingNode } from "@/components/CourseFileTree";
import { ArrowLeft, FileText, RefreshCw } from "lucide-react";
import { authFetch } from "@/utils/authFetch";
import { safeToLocaleDateString } from "@/utils/dateUtils";
import { useToast } from "@/hooks/use-toast";

interface CourseFileDetails {
  id: number;
  courseCode: string;
  courseTitle: string;
  teacherName: string;
  academicYear: string;
  status: string;
  submittedDate: string;
  section: string;
}

export default function ViewCourseFilePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [courseFileId, setCourseFileId] = useState<number | null>(null);
  const [courseFile, setCourseFile] = useState<CourseFileDetails | null>(null);
  const [headings, setHeadings] = useState<HeadingNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const idParam = searchParams.get('id');
    const storageId = localStorage.getItem('viewCourseFileId');
    const id = idParam ? parseInt(idParam) : storageId ? parseInt(storageId) : null;

    if (id) {
      setCourseFileId(id);
      loadData(id);
    } else {
      setLoading(false);
    }
  }, [searchParams]);

  const loadData = async (id: number) => {
    setLoading(true);
    try {
      // Load details
      const detailsRes = await authFetch(`/api/review/course-file/${id}`);
      if (detailsRes.ok) {
        const data = await detailsRes.json();
        setCourseFile({
          id: data.id,
          courseCode: data.courseCode || "",
          courseTitle: data.courseTitle || "",
          teacherName: data.teacherName || "",
          academicYear: data.academicYear || "",
          status: data.status || "PENDING",
          submittedDate: data.submittedDate || "",
          section: data.section || "",
        });
      } else {
        throw new Error("Failed to load details");
      }

      // Load tree
      const treeRes = await authFetch(`/api/review/course-file/${id}/tree`);
      if (treeRes.ok) {
        const tree = await treeRes.json();
        setHeadings(tree || []);
      } else {
        throw new Error("Failed to load structure");
      }

    } catch (error) {
      console.error("Failed to load course file:", error);
      toast({
        title: "Error",
        description: "Failed to load course file",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!courseFileId || !courseFile) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate("/teacher/courses")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Courses
          </Button>
        </div>
        <Card>
          <CardContent className="pt-6 text-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-muted-foreground">Course file not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate("/teacher/courses")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Courses
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">View Course File</h1>
            <p className="text-muted-foreground mt-1">
              {courseFile.courseCode} - {courseFile.courseTitle}
            </p>
          </div>
        </div>
        <Badge variant={courseFile.status === "APPROVED" ? "default" : "outline"}>
          {(courseFile.status || "").replace(/_/g, " ")}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Course File Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Academic Year</p>
              <p className="text-sm font-medium">{courseFile.academicYear}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Section</p>
              <p className="text-sm font-medium">{courseFile.section}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Submitted</p>
              <p className="text-sm font-medium">
                {courseFile.submittedDate ? safeToLocaleDateString(courseFile.submittedDate) : "Not submitted"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Teacher</p>
              <p className="text-sm font-medium">{courseFile.teacherName}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <CourseFileTree
        courseFileId={courseFile.id}
        courseCode={courseFile.courseCode}
        courseTitle={courseFile.courseTitle}
        headings={headings}
        isReadOnly={true}
      />
    </div>
  );
}

