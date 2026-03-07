import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { CheckCircle, XCircle, FileText, Eye, RefreshCw, Send, RotateCcw, AlertCircle, ShieldAlert, GraduationCap, Calendar, UserCheck, Archive } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { authFetch } from "@/utils/authFetch";
import { History, GitCompare } from "lucide-react";
import { VersionComparisonModal } from "@/components/VersionComparisonModal";
import { ChangeLogModal } from "@/components/ChangeLogModal";

interface PendingApproval {
  id: number;
  courseFileId: number;
  courseCode: string;
  courseTitle: string;
  teacherName: string;
  academicYear: string;
  section: string;
  status: string;
  forwardedBy?: string;
  forwardedAt?: string;
  subjectHeadComment?: string;
  hasIncorrectFiles?: boolean;
  versionCount?: number;
}

export default function HodApprovalsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [approvals, setApprovals] = useState<PendingApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showReturnDialog, setShowReturnDialog] = useState(false);
  const [selectedApproval, setSelectedApproval] = useState<PendingApproval | null>(null);
  const [comment, setComment] = useState("");

  // Feature modals
  const [comparisonFile, setComparisonFile] = useState<PendingApproval | null>(null);
  const [logFile, setLogFile] = useState<PendingApproval | null>(null);

  useEffect(() => { loadPendingApprovals(); }, []);

  const loadPendingApprovals = async () => {
    setLoading(true);
    try {
      const res = await authFetch("/api/hod/pending-approvals");
      if (res.ok) {
        const data = await res.json();
        setApprovals(Array.isArray(data) ? data : []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadArchive = async (item: PendingApproval) => {
    try {
      toast({ title: "Generating Archive...", description: "Please wait while we prepare the portfolio ZIP." });
      const res = await authFetch(`/api/archive/download/${item.courseFileId}`);
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Executive_Review_${item.courseCode}_${new Date().getTime()}.zip`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
        toast({ title: "Archive Generated", description: "Portfolio ZIP is ready for review." });
      } else {
        toast({ title: "Access Restricted", description: "You don't have permission to download this file.", variant: "destructive" });
      }
    } catch (err) {
      toast({ title: "Download Failed", variant: "destructive" });
    }
  };

  const handleApprove = async () => {
    if (!selectedApproval) return;
    setActionLoading(true);
    try {
      const res = await authFetch(`/api/hod/approvals/${selectedApproval.id}/approve`, {
        method: "POST",
        body: JSON.stringify({ comment: comment || "Final approval granted" }),
      });
      if (res.ok) {
        toast({ title: "Approved", description: "Portfolio finalized successfully." });
        setShowApproveDialog(false);
        loadPendingApprovals();
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleReturn = async () => {
    if (!selectedApproval || !comment.trim()) return;
    setActionLoading(true);
    try {
      const res = await authFetch(`/api/hod/approvals/${selectedApproval.id}/return`, {
        method: "POST",
        body: JSON.stringify({ comment }),
      });
      if (res.ok) {
        toast({ title: "Returned", description: "Feedback sent to the faculty member." });
        setShowReturnDialog(false);
        loadPendingApprovals();
      }
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><RefreshCw className="h-8 w-8 animate-spin text-primary" /></div>;

  const urgentCount = approvals.filter(a => a.hasIncorrectFiles).length;

  return (
    <div className="space-y-8 p-2">
      <div className="flex items-center justify-between bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Executive Reviews</h1>
          <p className="text-slate-500 font-medium">Final review stage for academic course portfolios.</p>
        </div>
        <Button variant="outline" onClick={loadPendingApprovals} className="rounded-xl px-6 font-bold text-slate-600 hover:bg-slate-50 border-slate-200">
          <RefreshCw className="h-4 w-4 mr-2" />
          Synchronize Data
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-white border-l-4 border-blue-500 shadow-sm transition-transform hover:scale-[1.01]">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-4 bg-blue-50 rounded-2xl text-blue-600"><GraduationCap className="h-8 w-8" /></div>
            <div><p className="text-xs font-black text-slate-400 uppercase tracking-widest">Total Pending</p><p className="text-3xl font-black text-slate-800">{approvals.length}</p></div>
          </CardContent>
        </Card>
        <Card className="bg-white border-l-4 border-red-500 shadow-sm transition-transform hover:scale-[1.01]">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-4 bg-red-50 rounded-2xl text-red-600"><ShieldAlert className="h-8 w-8" /></div>
            <div><p className="text-xs font-black text-slate-400 uppercase tracking-widest">Urgent Actions</p><p className="text-3xl font-black text-slate-800">{urgentCount}</p></div>
          </CardContent>
        </Card>
        <Card className="bg-white border-l-4 border-green-500 shadow-sm transition-transform hover:scale-[1.01]">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="p-4 bg-green-50 rounded-2xl text-green-600"><UserCheck className="h-8 w-8" /></div>
            <div><p className="text-xs font-black text-slate-400 uppercase tracking-widest">Team Performance</p><p className="text-md font-bold text-slate-700">100% Quality Checked</p></div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 shadow-xl overflow-hidden rounded-2xl">
        <CardHeader className="bg-slate-50/80 border-b p-6">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl font-black text-slate-800 flex items-center gap-2"><FileText className="h-6 w-6 text-blue-600" /> Awaiting Executive Review</CardTitle>
              <CardDescription className="text-slate-500 font-medium mt-1">Found {approvals.length} academic files ready for final validation.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {approvals.length === 0 ? (
            <div className="text-center py-20 bg-slate-50/20">
              <CheckCircle className="h-20 w-20 mx-auto mb-6 text-green-200" />
              <p className="text-2xl font-black text-slate-800">Operational Excellence!</p>
              <p className="text-slate-500 font-medium">No files are currently pending in your queue.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="font-bold text-slate-600 py-4 pl-6">COURSE IDENTITY</TableHead>
                    <TableHead className="font-bold text-slate-600">INSTRUCTOR</TableHead>
                    <TableHead className="font-bold text-slate-600 text-center">SESSION / SEC</TableHead>
                    <TableHead className="font-bold text-slate-600">QUEUE STATUS</TableHead>
                    <TableHead className="text-right pr-6 font-bold text-slate-600">DECISION</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {approvals.map((item) => (
                    <TableRow key={item.id} className="hover:bg-blue-50/30 transition-colors group">
                      <TableCell className="py-5 pl-6">
                        <div className="flex flex-col gap-1">
                          <p className="text-md font-black text-slate-900 leading-none">{item.courseCode}</p>
                          <p className="text-xs font-bold text-slate-500 uppercase tracking-tighter truncate max-w-[200px]">{item.courseTitle}</p>
                          {item.hasIncorrectFiles && (
                            <Badge className="w-fit bg-red-600 text-[9px] font-black h-4 px-1 rounded-sm mt-1">QUALITY FLAG</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-black text-slate-700 tracking-tight">{item.teacherName}</TableCell>
                      <TableCell className="text-center font-bold text-slate-500">
                        <div className="flex flex-col">
                          <span className="text-xs font-black text-slate-900 border border-slate-200 px-2 py-0.5 rounded-full inline-block mx-auto">{item.academicYear}</span>
                          <span className="text-[10px] mt-1">SEC: {item.section || "N/A"}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-slate-300" />
                          <span className="text-xs font-bold text-slate-600">Received {item.forwardedAt ? new Date(item.forwardedAt).toLocaleDateString() : 'N/A'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleDownloadArchive(item)} className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 font-bold rounded-lg" title="Download Archive"><Archive className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => navigate(`/hod/review/${item.id}`)} className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 font-bold rounded-lg"><Eye className="h-4 w-4 mr-1.5" /> Detailed View</Button>
                          <Button size="sm" variant="outline" onClick={() => { setSelectedApproval(item); setShowReturnDialog(true); }} className="text-red-500 border-red-100 hover:bg-red-50 hover:text-red-600 font-bold rounded-lg"><RotateCcw className="h-4 w-4" /></Button>
                          {item.versionCount && item.versionCount >= 2 && (
                            <Button variant="ghost" size="sm" onClick={() => setComparisonFile(item)} className="text-orange-600 hover:text-orange-700 hover:bg-orange-50 font-bold rounded-lg" title="Compare Versions"><GitCompare className="h-4 w-4" /></Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => setLogFile(item)} className="text-purple-600 hover:text-purple-700 hover:bg-purple-50 font-bold rounded-lg" title="Change Log"><History className="h-4 w-4" /></Button>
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

      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent className="sm:max-w-md rounded-2xl border-none shadow-2xl">
          <DialogHeader><DialogTitle className="text-2xl font-black text-green-700 flex items-center gap-2"><CheckCircle className="h-6 w-6" /> Executive Validation</DialogTitle></DialogHeader>
          <div className="space-y-6 pt-4">
            <div className="bg-green-50 p-4 rounded-xl border border-green-100">
              <p className="text-sm font-bold text-green-800">I confirm that this course portfolio meets all department quality standards and academic requirements.</p>
            </div>
            <div><Label className="text-xs font-black text-slate-400 uppercase">Closing Remarks</Label><Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Enter audit remarks..." className="mt-2 min-h-[100px] border-slate-200 focus:ring-green-500 rounded-xl" /></div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0"><Button variant="ghost" onClick={() => setShowApproveDialog(false)} className="rounded-xl font-bold">Rescind</Button><Button onClick={handleApprove} className="bg-green-600 hover:bg-green-700 rounded-xl font-bold px-8 shadow-lg shadow-green-100" disabled={actionLoading}>Finalize Portfolio</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* FEATURE MODALS */}
      {comparisonFile && (
        <VersionComparisonModal
          isOpen={!!comparisonFile}
          onClose={() => setComparisonFile(null)}
          courseFileId={comparisonFile.courseFileId}
          courseTitle={`${comparisonFile.courseCode} - ${comparisonFile.courseTitle}`}
        />
      )}
      {logFile && (
        <ChangeLogModal
          isOpen={!!logFile}
          onClose={() => setLogFile(null)}
          courseFileId={logFile.courseFileId}
          courseTitle={`${logFile.courseCode} - ${logFile.courseTitle}`}
        />
      )}
    </div>
  );
}
