import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KPICard } from "@/components/dashboard/KPICard";
import { useToast } from "@/hooks/use-toast";
import { authFetch } from "@/utils/authFetch";
import {
  BookOpen,
  ClipboardCheck,
  FileCheck,
  Clock,
  Eye,
  CheckCircle,
  ShieldAlert,
  RefreshCw,
  LayoutGrid,
  Calendar,
  Archive
} from "lucide-react";

interface PendingReview {
  id: number;
  courseFileId: number;
  courseCode: string;
  courseTitle: string;
  teacherName: string;
  submittedDate: string;
  status: string;
  hasIncorrectFiles?: boolean;
}

interface AssignedCourse {
  id: number;
  courseFileId: number;
  courseCode: string;
  courseTitle: string;
  teacherName: string;
  academicYear: string;
  section: string;
  status: string;
}

interface DashboardStats {
  assignedCourses: number;
  pendingReviews: number;
  approvedFiles: number;
  withHod: number;
  totalFiles: number;
}

export default function SubjectHeadDashboardPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [stats, setStats] = useState<DashboardStats>({
    assignedCourses: 0,
    pendingReviews: 0,
    approvedFiles: 0,
    withHod: 0,
    totalFiles: 0
  });
  const [pendingReviews, setPendingReviews] = useState<PendingReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadDashboardData(); }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      // 1. Pending Reviews
      const res = await authFetch("/api/subject-head/pending-approvals");
      if (res.ok) {
        const data = await res.json();
        setPendingReviews(Array.isArray(data) ? data : []);
      }

      // 2. Stats
      const statsRes = await authFetch("/api/subject-head/overview");
      if (statsRes.ok) {
        const d = await statsRes.json();
        setStats(prev => ({
          ...prev,
          approvedFiles: d.approvedFiles || 0,
          withHod: d.withHod || 0,
          totalFiles: d.totalFiles || 0
        }));
      }

      // 3. Courses
      const coursesRes = await authFetch("/api/subject-head/assigned-courses");
      if (coursesRes.ok) {
        const courses = await coursesRes.json();
        setStats(prev => ({
          ...prev,
          assignedCourses: Array.isArray(courses) ? courses.length : 0,
          pendingReviews: Array.isArray(courses) ? courses.filter((c: any) => c.status === "SUBMITTED").length : 0
        }));
      }

    } catch (error) {
      console.error("Dashboard load error:", error);
      toast({
        title: "Communication Error",
        description: "Failed to synchronize dashboard metrics.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadArchive = async (courseFileId: number, courseCode: string) => {
    try {
      const res = await authFetch(`/api/archive/download/${courseFileId}`);
      if (res.ok) {
        toast({ title: "Generating Archive...", description: "Please wait..." });
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Archive_${courseCode}_${new Date().getTime()}.zip`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
        toast({ title: "Archive Generated", description: "Course Portfolio ZIP is ready." });
      } else {
        toast({ title: "Access restricted", description: "You don't have permission to download this file.", variant: "destructive" });
      }
    } catch (err) {
      toast({ title: "Download failed", variant: "destructive" });
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
      <RefreshCw className="h-10 w-10 animate-spin text-blue-600" />
      <p className="text-slate-400 font-bold animate-pulse uppercase tracking-widest text-xs">Synchronizing Audit Data...</p>
    </div>
  );

  return (
    <div className="space-y-8 p-1">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Academic Oversight</h1>
          <p className="text-slate-500 font-medium tracking-tight">Monitoring and validation hub for course portfolio quality.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadDashboardData} className="rounded-xl font-bold border-slate-200">
            <RefreshCw className="h-4 w-4 mr-2" /> Sync
          </Button>
          <Button onClick={() => navigate("/subject-head/courses")} className="bg-blue-600 hover:bg-blue-700 font-bold rounded-xl shadow-lg shadow-blue-50 px-6">
            <LayoutGrid className="h-4 w-4 mr-2" /> My Sections
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-4">
        <KPICard label="Active Sections" value={String(stats.assignedCourses)} change="Assigned oversight" icon={BookOpen} color="text-blue-600" />
        <KPICard label="Awaiting Review" value={String(pendingReviews.length)} change="Need validation" icon={Clock} color="text-orange-600" />
        <KPICard label="Validated & Sent" value={String(stats.approvedFiles)} change="Approved to HOD" icon={FileCheck} color="text-green-600" />
        <KPICard label="Under HOD Review" value={String(stats.withHod)} change="Awaiting final sign-off" icon={ShieldAlert} color="text-purple-600" />
      </div>

      <Card className="rounded-2xl shadow-xl border-slate-200 overflow-hidden bg-white">
        <CardHeader className="bg-slate-50/50 border-b p-6">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl font-black text-slate-800 flex items-center gap-2">
                <ClipboardCheck className="h-6 w-6 text-orange-500" /> Queue Manager
              </CardTitle>
              <CardDescription className="font-bold text-slate-400 uppercase text-[10px] tracking-widest mt-1">
                Portfolios requiring audit action
              </CardDescription>
            </div>
            <Badge className="bg-orange-100 text-orange-700 font-black px-4 py-1.5 rounded-full border border-orange-200 uppercase text-[10px]">
              {pendingReviews.length} ACTION REQUIRED
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {pendingReviews.length === 0 ? (
            <div className="text-center py-24 bg-slate-50/20">
              <CheckCircle className="h-20 w-20 mx-auto mb-6 text-green-200" />
              <p className="text-2xl font-black text-slate-800">Operational Excellence!</p>
              <p className="text-slate-500 font-medium">All course files are currently processed and verified.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow>
                    <TableHead className="font-black text-slate-600 pl-6 py-4 uppercase text-[10px] tracking-widest">Portfolio Identity</TableHead>
                    <TableHead className="font-black text-slate-600 uppercase text-[10px] tracking-widest">Faculty Owner</TableHead>
                    <TableHead className="font-black text-slate-600 text-center uppercase text-[10px] tracking-widest">Submission</TableHead>
                    <TableHead className="font-black text-slate-600 uppercase text-[10px] tracking-widest">Compliance Status</TableHead>
                    <TableHead className="text-right pr-6 font-black text-slate-600 uppercase text-[10px] tracking-widest">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingReviews.map((review) => (
                    <TableRow key={review.id} className="hover:bg-blue-50/20 transition-all border-b border-slate-100 group">
                      <TableCell className="pl-6 py-5">
                        <div className="flex flex-col gap-1">
                          <span className="font-black text-slate-900 leading-none group-hover:text-blue-600 transition-colors uppercase tracking-tighter">{review.courseCode}</span>
                          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter truncate max-w-[200px]">{review.courseTitle}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-bold text-slate-700 tracking-tight">{review.teacherName}</TableCell>
                      <TableCell className="text-center">
                        <span className="text-[10px] font-black text-slate-800 bg-slate-100 px-3 py-1 rounded-full inline-block border border-slate-200">
                          {new Date(review.submittedDate).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[9px] font-black uppercase bg-blue-50 text-blue-700 border-blue-200">
                            {review.status.replace(/_/g, " ")}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="ghost" onClick={() => handleDownloadArchive(review.courseFileId, review.courseCode)} className="text-slate-600 hover:text-blue-600 hover:bg-blue-50">
                            <Archive className="h-4 w-4" />
                          </Button>
                          <Button size="sm" onClick={() => navigate(`/subject-head/review/${review.courseFileId}`)} className="bg-slate-900 hover:bg-black text-white font-bold rounded-xl px-6 shadow-md transition-all active:scale-95">
                            Launch Audit
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
