import { useEffect, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

import { authFetch } from "@/utils/authFetch";
import { getPrograms } from "@/api/programApi";
import { getBranches } from "@/api/branchApi";
import { getSemesters } from "@/api/semesterApi";

/* ===== TYPES ===== */
interface Program {
  id: number;
  name: string;
  department?: {
    id: number;
    name: string;
  };
}

interface Branch {
  id: number;
  name: string;
}

interface Semester {
  id: number;
  label: string;
}

interface Course {
  id: number;
  code: string;
  title: string;
  credits: number;
  contactHour: number;
  hasTheory: boolean;
  hasLab: boolean;
  hasProject: boolean;
}

/* ================= COMPONENT ================= */

export default function HodCoursesPage() {
  const { toast } = useToast();

  /* ===== STATE ===== */
  const [programs, setPrograms] = useState<Program[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);

  const [form, setForm] = useState({
    programId: "",
    branchId: "",
    semesterId: "",
    code: "",
    title: "",
    credits: "",
    contactHour: "",
    hasTheory: true,
    hasLab: false,
    hasProject: false,
  });

  /* ================= LOAD ================= */

  useEffect(() => {
    loadPrograms();
    loadCourses();
  }, []);

  const loadPrograms = async () => {
    try {
      const data = await getPrograms();
      setPrograms(Array.isArray(data) ? data : []);
    } catch {
      setPrograms([]);
    }
  };

  const loadCourses = async () => {
    try {
      const res = await authFetch("/api/hod/courses");

      if (!res.ok) {
        setCourses([]);
        return;
      }

      const data = await res.json();
      setCourses(Array.isArray(data) ? data : []);
    } catch {
      setCourses([]);
      toast({
        title: "Session expired",
        description: "Please login again",
        variant: "destructive",
      });
    }
  };

  /* ================= CASCADING ================= */

  const onProgramChange = async (programId: string) => {
    setForm({
      programId,
      branchId: "",
      semesterId: "",
      code: "",
      title: "",
      credits: "",
      contactHour: "",
    });

    setBranches([]);
    setSemesters([]);

    try {
      const data = await getBranches(Number(programId));
      setBranches(Array.isArray(data) ? data : []);
    } catch {
      setBranches([]);
    }
  };

  const onBranchChange = async (branchId: string) => {
    setForm(f => ({ ...f, branchId, semesterId: "" }));

    try {
      const data = await getSemesters(
        Number(form.programId),
        Number(branchId)
      );
      setSemesters(Array.isArray(data) ? data : []);
    } catch {
      setSemesters([]);
    }
  };

  /* ================= VALIDATION ================= */

  const isFormValid = () =>
    form.programId &&
    form.branchId &&
    form.semesterId &&
    form.code.trim() &&
    form.title.trim() &&
    Number(form.credits) > 0 &&
    Number(form.contactHour) > 0;

  /* ================= SAVE ================= */

  const saveCourse = async () => {
    if (!isFormValid()) {
      toast({ title: "Please fill all fields", variant: "destructive" });
      return;
    }

    const payload = {
      programId: Number(form.programId),
      branchId: Number(form.branchId),
      semesterId: Number(form.semesterId),
      code: form.code,
      title: form.title,
      credits: Number(form.credits),
      contactHour: Number(form.contactHour),
      hasTheory: form.hasTheory,
      hasLab: form.hasLab,
      hasProject: form.hasProject,
    };

    try {
      const res = await authFetch(
        editing ? `/api/hod/courses/${editing.id}` : "/api/hod/courses",
        {
          method: editing ? "PUT" : "POST",
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        try {
          const errData = await res.json();
          toast({ title: "Save failed", description: errData.message || "Unknown error", variant: "destructive" });
        } catch (e) {
          toast({ title: "Save failed", description: "Network response was not ok", variant: "destructive" });
        }
        return;
      }

      toast({ title: editing ? "Course updated" : "Course added" });
      resetForm();
      loadCourses();
    } catch {
      toast({ title: "Server error", variant: "destructive" });
    }
  };

  const resetForm = () => {
    setOpen(false);
    setEditing(null);
    setForm({
      programId: "",
      branchId: "",
      semesterId: "",
      code: "",
      title: "",
      credits: "",
      contactHour: "",
    });
  };

  const setEditingData = (c: Course) => {
    setEditing(c);
    setForm({
      programId: "", // Not editable usually or needs fetching
      branchId: "",
      semesterId: "",
      code: c.code,
      title: c.title,
      credits: String(c.credits),
      contactHour: String(c.contactHour),
      hasTheory: c.hasTheory,
      hasLab: c.hasLab,
      hasProject: c.hasProject,
    });
    setOpen(true);
  };

  /* ================= DELETE ================= */

  const deleteCourse = async (id: number) => {
    try {
      const res = await authFetch(`/api/hod/courses/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast({ title: "Course deleted" });
        loadCourses();
      }
    } catch {
      toast({ title: "Delete failed", variant: "destructive" });
    }
  };

  /* ================= UI ================= */

  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <h1 className="text-3xl font-bold">Courses</h1>
        <Button onClick={() => setOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Add Course
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Title</TableHead>
            <TableHead>Components</TableHead>
            <TableHead>Credits</TableHead>
            <TableHead>Hours</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {courses.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted">
                No courses found
              </TableCell>
            </TableRow>
          )}

          {courses.map(c => (
            <TableRow key={c.id}>
              <TableCell className="font-medium">{c.code}</TableCell>
              <TableCell>{c.title}</TableCell>
              <TableCell>
                <div className="flex gap-1">
                  {c.hasTheory && <Badge variant="outline" className="bg-blue-50 text-blue-700">T</Badge>}
                  {c.hasLab && <Badge variant="outline" className="bg-purple-50 text-purple-700">L</Badge>}
                  {c.hasProject && <Badge variant="outline" className="bg-orange-50 text-orange-700">P</Badge>}
                </div>
              </TableCell>
              <TableCell>{c.credits}</TableCell>
              <TableCell>{c.contactHour}</TableCell>
              <TableCell className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditingData(c)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => deleteCourse(c.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {/* ===== DIALOG ===== */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Course" : "Add Course"}
            </DialogTitle>
          </DialogHeader>

          <Label>Program</Label>
          <Select value={form.programId} onValueChange={onProgramChange}>
            <SelectTrigger>
              <SelectValue placeholder="Select Program" />
            </SelectTrigger>
            <SelectContent>
              {programs.map(p => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.name} ({p.department?.name || "No Dept"})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Label>Branch</Label>
          <Select value={form.branchId} onValueChange={onBranchChange}>
            <SelectTrigger>
              <SelectValue placeholder="Select Branch" />
            </SelectTrigger>
            <SelectContent>
              {branches.map(b => (
                <SelectItem key={b.id} value={String(b.id)}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Label>Semester</Label>
          <Select
            value={form.semesterId}
            onValueChange={v =>
              setForm(f => ({ ...f, semesterId: v }))
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Semester" />
            </SelectTrigger>
            <SelectContent>
              {semesters.map(s => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Label>Code</Label>
          <Input
            value={form.code}
            onChange={e =>
              setForm(f => ({ ...f, code: e.target.value }))
            }
          />

          <Label>Title</Label>
          <Input
            value={form.title}
            onChange={e =>
              setForm(f => ({ ...f, title: e.target.value }))
            }
          />

          <Label>Credits</Label>
          <Input
            type="number"
            value={form.credits}
            onChange={e =>
              setForm(f => ({ ...f, credits: e.target.value }))
            }
          />

          <Label>Contact Hours</Label>
          <Input
            type="number"
            value={form.contactHour}
            onChange={e =>
              setForm(f => ({ ...f, contactHour: e.target.value }))
            }
          />

          <div className="mt-4 space-y-4">
            <Label>Course Components</Label>
            <div className="flex items-center gap-6 p-3 border rounded-lg bg-muted/20">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="theory"
                  checked={form.hasTheory}
                  onChange={e => setForm(f => ({ ...f, hasTheory: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <Label htmlFor="theory" className="cursor-pointer">Theory</Label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="lab"
                  checked={form.hasLab}
                  onChange={e => setForm(f => ({ ...f, hasLab: e.target.checked }))}
                  className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                />
                <Label htmlFor="lab" className="cursor-pointer">Lab</Label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="project"
                  checked={form.hasProject}
                  onChange={e => setForm(f => ({ ...f, hasProject: e.target.checked }))}
                  className="w-4 h-4 text-orange-600 border-gray-300 rounded focus:ring-orange-500"
                />
                <Label htmlFor="project" className="cursor-pointer">Project</Label>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-6">
            <Button onClick={saveCourse}>
              {editing ? "Update" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
