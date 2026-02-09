import { useEffect, useState } from "react";
import { KPICard } from "@/components/dashboard/KPICard";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity, FileText, Clock, Upload, Target, BookOpen, MessageSquare, UploadCloud, ChevronRight, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/utils/authFetch";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

/* =======================
   TYPES
======================= */

interface DashboardStats {
  myCourses: number;
  courseFiles: number;
  totalDocuments: number;
  notifications: number;
}

interface CourseCompletion {
  courseCode: string;
  courseTitle: string;
  progress: number;
}

interface ActivityItem {
  action: string;
  details: string;
  timestamp: string;
}

interface DailyUpload {
  day: string;
  count: number;
}

/* =======================
   COMPONENT
======================= */

export default function Dashboard() {
  const { user } = useAuth();

  const [stats, setStats] = useState<DashboardStats>({
    myCourses: 0,
    courseFiles: 0,
    totalDocuments: 0,
    notifications: 0,
  });

  const [courseCompletions, setCourseCompletions] = useState<CourseCompletion[]>([]);
  const [uploadActivity, setUploadActivity] = useState<DailyUpload[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);
  const [profile, setProfile] = useState<{ name: string, firstName: string, lastName: string } | null>(null);
  const [loading, setLoading] = useState(true);

  /* =======================
     LOAD DATA
  ======================= */

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [sumRes, actRes, recRes, progRes, profRes] = await Promise.all([
        authFetch("/api/teacher/dashboard/summary"),
        authFetch("/api/teacher/dashboard/upload-activity"),
        authFetch("/api/teacher/dashboard/recent-activity"),
        authFetch("/api/teacher/dashboard/course-progress"),
        authFetch("/api/profile")
      ]);

      if (sumRes.ok) setStats(await sumRes.json());
      if (actRes.ok) setUploadActivity(await actRes.json());
      if (recRes.ok) setRecentActivity(await recRes.json());
      if (progRes.ok) setCourseCompletions(await progRes.json());
      if (profRes.ok) setProfile(await profRes.json());

    } catch (error) {
      console.error("Failed to load dashboard data:", error);
      toast.error("Some dashboard components failed to load");
    } finally {
      setLoading(false);
    }
  };

  /* =======================
     KPI DATA
  ======================= */

  const kpiData = [
    {
      label: "My Courses",
      value: String(stats.myCourses),
      change: "Active this semester",
      icon: BookOpen,
      color: "text-blue-600",
      bgColor: "bg-blue-500/10"
    },
    {
      label: "Course Files",
      value: String(stats.courseFiles),
      change: "Created by you",
      icon: FileText,
      color: "text-indigo-600",
      bgColor: "bg-indigo-500/10"
    },
    {
      label: "Documents",
      value: String(stats.totalDocuments),
      change: "Uploaded files",
      icon: UploadCloud,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10"
    },
    {
      label: "Notifications",
      value: String(stats.notifications),
      change: "Unread alerts",
      icon: MessageSquare,
      color: "text-emerald-600",
      bgColor: "bg-emerald-500/10"
    },
  ];

  /* =======================
     UI
  ======================= */

  if (loading) {
    return (
      <div className="flex flex-col gap-4 items-center justify-center h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-muted-foreground animate-pulse">Gathering your teaching stats...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
            {profile ? `Welcome, ${profile.firstName} ${profile.lastName}` : `Welcome!`}
          </h1>
          <p className="text-muted-foreground mt-1">
            Teacher Dashboard • {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/teacher/upload">
            <Button className="bg-primary hover:shadow-lg transition-all">
              <Upload className="h-4 w-4 mr-2" />
              Quick Upload
            </Button>
          </Link>
          <Button variant="outline" onClick={loadDashboardData} className="hover:bg-muted">
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {kpiData.map((stat) => (
          <KPICard key={stat.label} {...stat} />
        ))}
      </div>

      {/* MID SECTION */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Upload Activity Chart */}
        <Card className="lg:col-span-2 shadow-sm border-muted/50">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="space-y-1">
              <CardTitle>Upload Activity</CardTitle>
              <CardDescription>Weekly file uploads distribution</CardDescription>
            </div>
            <Badge variant="secondary" className="font-normal">This Week</Badge>
          </CardHeader>
          <CardContent className="pl-2">
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={uploadActivity}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                  <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '12px',
                      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                    }}
                  />
                  <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} barSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Course File Completion */}
        <Card className="shadow-sm border-muted/50">
          <CardHeader>
            <CardTitle className="text-lg">Course Progress</CardTitle>
            <CardDescription>Headings with doc uploads</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {courseCompletions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center space-y-2">
                <Target className="h-10 w-10 text-muted/30" />
                <p className="text-sm text-muted-foreground">No active course files found</p>
              </div>
            ) : (
              courseCompletions.map((course) => (
                <div key={course.courseCode} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex flex-col">
                      <span className="font-semibold">{course.courseCode}</span>
                      <span className="text-[10px] text-muted-foreground truncate w-32">{course.courseTitle}</span>
                    </div>
                    <span className="text-xs font-bold text-primary">{course.progress}%</span>
                  </div>
                  <Progress value={course.progress} className="h-1.5" />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* BOTTOM SECTION */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Recent Activity */}
        <Card className="md:col-span-2 shadow-sm border-muted/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Activity className="h-5 w-5 text-primary" />
              Recent Updates
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {recentActivity.length > 0 ? (
                recentActivity.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-4 p-3 rounded-xl hover:bg-muted/50 transition-all border-l-2 border-transparent hover:border-primary">
                    <div className="rounded-full bg-primary/10 p-2.5 mt-0.5 flex-shrink-0">
                      <Clock className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {log.action}
                      </p>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {log.details}
                      </p>
                    </div>
                    <div className="text-[10px] font-medium text-muted-foreground whitespace-nowrap bg-muted px-2 py-1 rounded-full uppercase tracking-tighter">
                      {formatDistanceToNow(new Date(log.timestamp))} ago
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center py-10 text-muted-foreground text-sm">No recent activity found</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick Links */}
        <Card className="shadow-sm border-muted/50 bg-primary/[0.02]">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Shortcuts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link to="/teacher/courses" className="block group">
              <Button variant="ghost" className="w-full justify-between hover:bg-white dark:hover:bg-background border border-transparent hover:border-border shadow-none py-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium">My Assignments</span>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
            <Link to="/teacher/files" className="block group">
              <Button variant="ghost" className="w-full justify-between hover:bg-white dark:hover:bg-background border border-transparent hover:border-border shadow-none py-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-600">
                    <FileText className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium">Manage Course Files</span>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
            <Link to="/teacher/reports" className="block group">
              <Button variant="ghost" className="w-full justify-between hover:bg-white dark:hover:bg-background border border-transparent hover:border-border shadow-none py-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600">
                    <Target className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium">Analytics & Reports</span>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
