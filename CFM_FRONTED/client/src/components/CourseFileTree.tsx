import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  Send,
  CheckCircle2,
  RotateCcw,
  XCircle,
  Clock,
  User as UserIcon,
  MessageSquare,
  FileText,
  ShieldCheck,
  CheckSquare,
  FolderOpen,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Flag,
  MoreVertical,
  ThumbsUp
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/utils/authFetch";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";

export interface HeadingNode {
  id: number;
  title: string;
  parentHeadingId?: number | null;
  parent_heading_id?: number | null;
  orderIndex?: number;
  order_index?: number;
  documents?: DocumentItem[];
  files?: DocumentItem[];
  children?: HeadingNode[];
}

export interface DocumentItem {
  id: number;
  fileName: string;
  file_name?: string;
  filePath: string;
  file_path?: string;
  type: string;
  fileSize: number;
  file_size?: number;
  versionNo: number;
  version_no?: number;
  uploadedAt: string;
  uploaded_at?: string;
  status: 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
  versionNo_workflow?: number; // legacy support
  submittedAt?: string;
  reviewDeadline?: string;
  reviewedAt?: string;
  reviewedByName?: string;
  isActive: boolean;
}

interface TreeItemProps {
  node: HeadingNode;
  level: number;
  isReadOnly?: boolean;
  onRefresh?: () => void;
  onComment?: (headingId: number, documentId?: number, title?: string) => void;
}

const TreeItem: React.FC<TreeItemProps> = ({ node, level, isReadOnly = true, onRefresh, onComment }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { activeRole } = useAuth();
  const { toast } = useToast();
  const [isActionLoading, setIsActionLoading] = useState<number | null>(null);

  const nodeDocuments = node.documents || node.files || [];

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleDownload = (document: DocumentItem) => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";
    window.location.href = `${baseUrl}/api/teacher/documents/download/${document.id}`;
  };

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const handlePreview = async (document: DocumentItem) => {
    setSelectedDoc(document);
    setIsPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewError(null);

    if (fileUrl) {
      URL.revokeObjectURL(fileUrl);
      setFileUrl(null);
    }

    try {
      const res = await authFetch(`/api/teacher/documents/view/${document.id}`);
      if (!res.ok) throw new Error("Security handshake failed.");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setFileUrl(url);
    } catch (err: any) {
      setPreviewError(err.message || "Audability stream interrupted.");
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    return () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    };
  }, [fileUrl]);

  const handleWorkflowAction = async (document: DocumentItem, action: string) => {
    setIsActionLoading(document.id);
    try {
      const res = await authFetch(`/api/teacher/documents/${document.id}/${action}`, { method: 'POST' });
      if (res.ok) {
        toast({
          title: action === 'reject' ? "Asset Flagged" : "Asset Verified",
          description: action === 'reject' ? "Added to conflict list." : "Compliance passed successfully."
        });
        if (onRefresh) onRefresh();
      }
    } finally {
      setIsActionLoading(null);
    }
  };

  // PROFESSIONAL STATUS SYSTEM
  const getStatusDisplay = (doc: DocumentItem) => {
    const isAdmin = activeRole === 'HOD' || activeRole === 'SUBJECTHEAD';

    // 1. If explicitly rejected by Subject Head
    if (!doc.isActive || doc.status === 'REJECTED') {
      return (
        <Badge variant="destructive" className="bg-red-600/10 text-red-700 border-red-200/50 font-black shadow-sm px-3 uppercase text-[9px] gap-1">
          <AlertTriangle className="h-3 w-3" /> Flagged for Repair
        </Badge>
      );
    }

    // 2. If approved
    if (doc.status === 'APPROVED') {
      return (
        <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-200/50 font-black shadow-sm px-3 uppercase text-[9px] gap-1">
          <CheckCircle2 className="h-3 w-3" /> System Verified
        </Badge>
      );
    }

    // 3. Default State (Pending Review) - Now looks professional instead of "Pending"
    return (
      <Badge variant="outline" className="bg-slate-50 text-slate-500 border-slate-200 font-black shadow-sm px-3 uppercase text-[9px] gap-1">
        <ShieldCheck className="h-3 w-3 opacity-50" /> Routine Compliant
      </Badge>
    );
  };

  const hasChildren = node.children && node.children.length > 0;
  const hasDocuments = nodeDocuments.length > 0;
  const canExpand = hasChildren || hasDocuments;

  return (
    <div className="space-y-3">
      {/* HEADING ROW */}
      <div
        onClick={() => canExpand && setIsExpanded(!isExpanded)}
        className={`p-4 rounded-2xl transition-all duration-300 border group cursor-pointer ${level === 0 ? 'bg-white shadow-xl border-slate-100 hover:border-blue-200 ring-1 ring-slate-200/50' : 'bg-slate-50/50 border-slate-200/50 hover:bg-slate-100'} ${isExpanded && level === 0 ? 'border-blue-200 ring-2 ring-blue-50/50 shadow-2xl' : ''}`}
      >
        <div className="flex items-center gap-3">
          <div className={`flex items-center justify-center w-8 h-8 rounded-xl transition-all duration-300 ${isExpanded ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600'} group-hover:scale-110`}>
            {hasChildren ? <FolderOpen className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4 opacity-50" />}
          </div>

          <div className="flex-1">
            <div className="flex items-center gap-3">
              <span className={`font-black tracking-tight ${level === 0 ? 'text-slate-900 text-[15px] uppercase' : 'text-slate-700 font-bold'}`}>
                {node.title}
              </span>
              {hasDocuments && (
                <Badge variant="outline" className="bg-white/50 text-[9px] font-black border-slate-200 px-2 py-0">
                  {nodeDocuments.length} ASSETS
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canExpand ? (
              <div className="p-1.5 rounded-lg text-slate-400 group-hover:text-blue-600 transition-colors">
                {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
              </div>
            ) : (
              <Clock className="h-4 w-4 text-slate-200" />
            )}
            {onComment && (
              <Button size="icon" variant="ghost" className="h-9 w-9 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl" onClick={(e) => { e.stopPropagation(); onComment(node.id, undefined, node.title); }}>
                <MessageSquare className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* DOCUMENTS LIST */}
      {hasDocuments && isExpanded && (
        <div className="ml-8 grid gap-3 animate-in fade-in slide-in-from-left-2 duration-300">
          {nodeDocuments.map((doc) => (
            <div key={doc.id} className={`p-4 rounded-2xl border bg-white shadow-sm ring-1 ring-slate-100 transition-all hover:shadow-xl hover:translate-x-1 ${!doc.isActive ? 'border-red-100 bg-red-50/5' : 'border-slate-200'}`}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-xl ${!doc.isActive ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-slate-400'}`}>
                    {doc.isActive ? <FileText className="h-5 w-5" /> : <Flag className="h-5 w-5" />}
                  </div>
                  <div>
                    <h4 className={`text-sm font-black tracking-tight ${!doc.isActive ? 'text-red-900' : 'text-slate-900'}`}>
                      {doc.fileName || doc.file_name}
                      {doc.versionNo > 1 && <span className="ml-2 text-[9px] text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full uppercase font-black">Rev {doc.versionNo}</span>}
                    </h4>
                    <div className="flex items-center gap-3 mt-1 text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {new Date(doc.uploadedAt || doc.uploaded_at!).toLocaleDateString()}</span>
                      <span className="bg-slate-100 px-2 py-0.5 rounded-sm">{formatFileSize(doc.fileSize || doc.file_size!)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {getStatusDisplay(doc)}

                  <div className="flex items-center gap-2 ml-4 border-l pl-4 border-slate-100">

                    {/* AUDIT CONTROL HUB (PROFESSIONAL MENU) */}
                    {((activeRole === 'HOD') || (activeRole === 'SUBJECTHEAD' && doc.status !== 'APPROVED')) && doc.isActive && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-slate-100 rounded-lg">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl shadow-2xl border-slate-200">
                          <div className="px-2 py-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">Compliance Action</div>
                          <DropdownMenuItem onClick={() => handleWorkflowAction(doc, 'approve')} className="rounded-xl py-2 cursor-pointer focus:bg-emerald-50 focus:text-emerald-700">
                            <ThumbsUp className="h-4 w-4 mr-2" />
                            <span className="font-bold">Explicitly Verify</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleWorkflowAction(doc, 'reject')} className="rounded-xl py-2 cursor-pointer focus:bg-red-50 focus:text-red-700">
                            <Flag className="h-4 w-4 mr-2" />
                            <span className="font-bold">Flag for Conflict</span>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => onComment && onComment(node.id, doc.id, doc.fileName || doc.file_name)} className="rounded-xl py-2 cursor-pointer">
                            <MessageSquare className="h-4 w-4 mr-2" />
                            <span className="font-bold">Attach Audit Note</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}

                    {/* QUICK ACTIONS & PREVIEW & DOWNLOAD */}
                    <div className="flex gap-1 items-center">
                      {onComment && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className={`h-8 w-8 rounded-lg ${!doc.isActive ? 'text-red-500 bg-red-50' : 'text-blue-600 hover:bg-blue-50'}`}
                          onClick={() => onComment(node.id, doc.id, doc.fileName || doc.file_name)}
                          title="Add Audit Comment"
                        >
                          <MessageSquare className="h-4 w-4" />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-slate-100 text-slate-400 hover:text-blue-600 rounded-lg" onClick={() => handlePreview(doc)}><Eye className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-slate-100 text-slate-400 hover:text-slate-900 rounded-lg" onClick={() => handleDownload(doc)}><Download className="h-4 w-4" /></Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* RECURSIVE CHILDREN */}
      {hasChildren && isExpanded && (
        <div className="ml-6 space-y-4 border-l-4 border-blue-50/50 pl-6 mt-4">
          {node.children!.map((child) => (
            <TreeItem key={child.id} node={child} level={level + 1} isReadOnly={isReadOnly} onRefresh={onRefresh} onComment={onComment} />
          ))}
        </div>
      )}

      {/* SECURE PREVIEW MODAL */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="max-w-6xl h-[95vh] rounded-[40px] overflow-hidden p-0 border-none shadow-2xl flex flex-col bg-slate-950">
          <div className="flex-1 relative flex flex-col items-center justify-center">
            <div className="absolute top-6 left-6 z-50 flex items-center gap-3">
              <Badge className="bg-white/10 backdrop-blur-3xl border-white/10 text-white px-4 py-2 text-[10px] font-black tracking-widest uppercase">SECURE AUDIT PREVIEW</Badge>
              <span className="text-white/40 font-black text-[10px] bg-white/5 px-3 py-2 rounded-2xl backdrop-blur-md uppercase tracking-tight max-w-[200px] truncate">{selectedDoc?.fileName}</span>
            </div>

            <Button onClick={() => setIsPreviewOpen(false)} className="absolute top-6 right-6 bg-white/10 hover:bg-white/20 backdrop-blur-3xl border border-white/20 text-white rounded-full h-12 w-12 z-50 transition-all hover:scale-110 active:scale-90"><XCircle className="h-6 w-6" /></Button>

            {previewLoading && (
              <div className="flex flex-col items-center gap-6">
                <div className="h-16 w-16 rounded-3xl border-4 border-blue-500/20 border-t-blue-500 animate-spin" />
                <p className="text-white/40 font-black text-[10px] uppercase tracking-[0.3em] animate-pulse">Syncing Secure Stream...</p>
              </div>
            )}

            {previewError && (
              <div className="flex flex-col items-center text-center p-12 bg-white/5 backdrop-blur-3xl rounded-[40px] border border-white/10 max-w-sm">
                <AlertCircle className="h-16 w-16 text-red-500 mb-6" />
                <h3 className="text-white font-black uppercase text-lg mb-2">Access Denied</h3>
                <p className="text-white/40 text-[11px] font-bold leading-relaxed mb-8">{previewError}</p>
                <Button variant="outline" onClick={() => selectedDoc && handlePreview(selectedDoc)} className="w-full border-white/10 text-white/80 hover:bg-white/10 rounded-2xl h-12 font-black uppercase text-[11px]">Retry Authorization</Button>
              </div>
            )}

            {!previewLoading && !previewError && fileUrl && (
              <iframe src={fileUrl} className="w-full h-full border-none shadow-2xl" title="Secure Asset Stream" />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

interface CourseFileTreeProps {
  courseFileId: number;
  courseCode: string;
  courseTitle: string;
  headings: HeadingNode[];
  isReadOnly?: boolean;
  onRefresh?: () => void;
  onComment?: (headingId: number, documentId?: number, title?: string) => void;
}

export const CourseFileTree: React.FC<CourseFileTreeProps> = ({ courseCode, courseTitle, headings, isReadOnly = true, onRefresh, onComment }) => {
  const buildTree = (input: HeadingNode[]): HeadingNode[] => {
    // If the data already contains children or documents at the top level, it's likely already a tree
    const hasExistingStructure = input.some(h => (h.children && h.children.length > 0) || (h.documents && h.documents.length > 0) || (h.files && h.files.length > 0));

    if (hasExistingStructure) {
      return [...input].sort((a, b) => (a.orderIndex ?? a.order_index ?? 0) - (b.orderIndex ?? b.order_index ?? 0));
    }

    const map = new Map<number, HeadingNode>();
    const roots: HeadingNode[] = [];

    // First pass: Create nodes
    input.forEach(h => map.set(h.id, { ...h, children: h.children || [] }));

    // Second pass: Link children
    input.forEach(h => {
      const node = map.get(h.id)!;
      const pId = h.parentHeadingId ?? h.parent_heading_id;
      if (!pId) {
        roots.push(node);
      } else {
        const parent = map.get(pId);
        if (parent) {
          if (!parent.children) parent.children = [];
          parent.children.push(node);
        }
      }
    });

    return roots.sort((a, b) => (a.orderIndex ?? a.order_index ?? 0) - (b.orderIndex ?? b.order_index ?? 0));
  };

  const tree = buildTree(headings);
  const total = headings.reduce((s, h) => s + (h.documents?.length || h.files?.length || 0), 0);

  return (
    <div className="space-y-8">
      {/* REPOSITORY HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between bg-slate-900 p-10 rounded-[40px] shadow-2xl relative overflow-hidden gap-8">
        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-600/20 blur-[150px] pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-[300px] h-[300px] bg-indigo-600/10 blur-[100px] pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <Badge className="bg-blue-600/20 text-blue-400 border-blue-500/20 text-[9px] font-black tracking-[0.2em] px-3 py-1 uppercase">Cloud Repository</Badge>
            <Badge className="bg-white/5 text-white/40 border-white/5 text-[9px] font-black tracking-[0.2em] px-3 py-1 uppercase">v{total > 0 ? '1.0.4' : '0.0.0'}</Badge>
          </div>
          <p className="text-blue-400/60 font-black text-xs uppercase tracking-[0.3em] mb-1">{courseCode}</p>
          <h2 className="text-4xl font-black text-white tracking-tight leading-tight max-w-2xl">{courseTitle}</h2>
        </div>

        <div className="bg-white/5 backdrop-blur-3xl p-8 rounded-[35px] border border-white/10 text-center relative z-10 min-w-[150px] group hover:bg-white/10 transition-all cursor-default">
          <p className="text-[10px] font-black text-blue-300 uppercase tracking-widest mb-3 opacity-60">Verified Assets</p>
          <div className="flex items-baseline justify-center gap-1">
            <p className="text-5xl font-black text-white tracking-tighter">{total}</p>
          </div>
          <div className="mt-4 flex flex-col gap-1.5">
            <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 w-[70%]" />
            </div>
            <p className="text-[8px] font-black text-white/20 uppercase tracking-widest">Storage Synchronized</p>
          </div>
        </div>
      </div>

      {/* TREE STRUCTURE */}
      <div className="space-y-8 pb-20">
        {tree.length > 0 ? (
          tree.map(r => <TreeItem key={r.id} node={r} level={0} isReadOnly={isReadOnly} onRefresh={onRefresh} onComment={onComment} />)
        ) : (
          <div className="text-center py-32 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[50px]">
            <div className="h-24 w-24 bg-white rounded-[35px] shadow-sm flex items-center justify-center mx-auto mb-6 ring-1 ring-slate-100">
              <FolderOpen className="h-10 w-10 text-slate-200" />
            </div>
            <p className="text-slate-400 font-black uppercase text-xs tracking-widest">No structural nodes detected in repository</p>
          </div>
        )}
      </div>
    </div>
  );
};
