import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CourseFileTree, HeadingNode } from "@/components/CourseFileTree";
import { ArrowLeft, FileText, RefreshCw, User, ShieldCheck, CheckCircle2 } from "lucide-react";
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
  revisionNumber?: number;
}

export default function ViewCourseFilePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [courseFileId, setCourseFileId] = useState<number | null>(null);
  const [courseFile, setCourseFile] = useState<CourseFileDetails | null>(null);
  const [headings, setHeadings] = useState<HeadingNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingRevision, setCreatingRevision] = useState(false);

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
          revisionNumber: data.revisionNumber || 1,
        });
      }
      const treeRes = await authFetch(`/api/review/course-file/${id}/tree`);
      if (treeRes.ok) {
        const tree = await treeRes.json();
        setHeadings(tree || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRevision = async () => {
    if (!courseFile) return;
    setCreatingRevision(true);
    try {
      const res = await authFetch(`/api/teacher/course-file/${courseFile.id}/revision`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        toast({ title: "Success", description: "Created new revision v" + data.revisionNumber });
        navigate(`/teacher/course-structure/${data.id}`);
      }
    } finally {
      setCreatingRevision(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><RefreshCw className="h-8 w-8 animate-spin text-primary" /></div>;

  if (!courseFile) return <Card className="m-6"><CardContent className="p-12 text-center text-slate-400"><FileText className="h-12 w-12 mx-auto mb-4 opacity-20" />Record not found</CardContent></Card>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-xl shadow-sm border border-slate-100">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full"><ArrowLeft className="h-5 w-5" /></Button>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Course Portfolio Details</h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="secondary" className="font-mono">{courseFile.courseCode}</Badge>
              <span className="text-slate-400 text-sm">•</span>
              <p className="text-slate-600 font-medium">{courseFile.courseTitle}</p>
              {courseFile.revisionNumber! > 1 && <Badge className="bg-amber-100 text-amber-700 border-amber-200">Rev {courseFile.revisionNumber}</Badge>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {courseFile.status === "APPROVED" && (
            <Button className="bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-100" onClick={handleCreateRevision} disabled={creatingRevision}><RefreshCw className={`h-4 w-4 mr-2 ${creatingRevision ? 'animate-spin' : ''}`} />Create Revision</Button>
          )}
          <Badge className={courseFile.status === "APPROVED" ? "bg-green-600 px-4 py-1" : "bg-blue-600 px-4 py-1"}>{(courseFile.status || "").replace(/_/g, " ")}</Badge>
        </div>
      </div>

      <Card className="bg-slate-50/50 border-none shadow-none">
        <CardContent className="pt-10 pb-6">
          <div className="flex items-center w-full max-w-2xl mx-auto px-4">
            <div className="flex flex-col items-center flex-1 relative">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all shadow-sm ${courseFile.status === 'DRAFT' ? 'bg-blue-100 border-blue-600 text-blue-700' : 'bg-green-600 border-green-600 text-white'}`}><User className="h-5 w-5" /></div>
              <span className="text-[11px] font-bold mt-2 text-slate-500 uppercase">Self</span>
              <div className="absolute top-5 left-[60%] w-[80%] h-0.5 bg-slate-200 -z-10" />
            </div>
            <div className="flex flex-col items-center flex-1 relative">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all shadow-sm ${courseFile.status === 'SUBMITTED' ? 'bg-amber-100 border-amber-600 text-amber-700' : (courseFile.status === 'UNDER_REVIEW_HOD' || courseFile.status === 'APPROVED') ? 'bg-green-600 border-green-600 text-white' : 'bg-white border-slate-200 text-slate-400'}`}><ShieldCheck className="h-5 w-5" /></div>
              <span className="text-[11px] font-bold mt-2 text-slate-500 uppercase">Subject Head</span>
              <div className="absolute top-5 left-[60%] w-[80%] h-0.5 bg-slate-200 -z-10" />
            </div>
            <div className="flex flex-col items-center flex-1">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all shadow-sm ${courseFile.status === 'UNDER_REVIEW_HOD' ? 'bg-purple-100 border-purple-600 text-purple-700' : courseFile.status === 'APPROVED' ? 'bg-green-600 border-green-600 text-white' : 'bg-white border-slate-200 text-slate-400'}`}><CheckCircle2 className="h-5 w-5" /></div>
              <span className="text-[11px] font-bold mt-2 text-slate-500 uppercase">HOD Approval</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg font-bold flex items-center gap-2"><FileText className="h-5 w-5 text-blue-500" /> Portfolio Master Data</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div><Label className="text-slate-400 text-xs font-bold uppercase">Academic Year</Label><p className="font-semibold text-slate-800">{courseFile.academicYear}</p></div>
            <div><Label className="text-slate-400 text-xs font-bold uppercase">Mapped Section</Label><p className="font-semibold text-slate-800">{courseFile.section}</p></div>
            <div><Label className="text-slate-400 text-xs font-bold uppercase">Latest Submission</Label><p className="font-semibold text-slate-800">{courseFile.submittedDate ? safeToLocaleDateString(courseFile.submittedDate) : "Draft Status"}</p></div>
            <div><Label className="text-slate-400 text-xs font-bold uppercase">Primary Owner</Label><p className="font-semibold text-slate-800">{courseFile.teacherName}</p></div>
          </div>
        </CardContent>
      </Card>

      <div className="rounded-xl border shadow-lg bg-white overflow-hidden">
        <div className="bg-slate-50 p-4 border-b flex items-center gap-2 font-bold text-slate-700"><FolderOpen className="h-5 w-5 text-blue-600" /> Course Structure & Files</div>
        <div className="p-6">
          <CourseFileTree courseFileId={courseFile.id} courseCode={courseFile.courseCode} courseTitle={courseFile.courseTitle} headings={headings} isReadOnly={true} onRefresh={() => loadData(courseFileId!)} />
        </div>
      </div>
    </div>
  );
}
