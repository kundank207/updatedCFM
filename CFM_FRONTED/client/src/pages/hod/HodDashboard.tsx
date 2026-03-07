import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KPICard } from "@/components/dashboard/KPICard";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/utils/authFetch";
import {
  getOverview,
  getFacultyPerformance,
  getWeeklyEngagement
} from "@/api/hodApi";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import {
  Shield,
  Star,
  TrendingUp,
  User,
  BookOpen,
  BarChart2,
  Clock,
} from "lucide-react";

/* =======================
   TYPES
======================= */

interface DashboardStats {
  teacherCount: number;
  pendingApprovals: number;
  totalCourses: number;
  totalFiles: number;
  activityPercent: number;
}

interface PendingApproval {
  id: number;
  courseFileId: number;
  courseCode: string;
  courseTitle: string;
  teacherName: string;
  submittedDate: string;
  stage: string;
}

interface FacultyMember {
  id: number;
  name: string;
  email: string;
  role: string;
  designation: string;
  departmentName: string;
}

/* =======================
   STATIC DATA FOR CHARTS
======================= */

const COLORS = ["#8b5cf6", "#6366f1", "#06b6d4", "#f43f5e", "#f59e0b"];

/* =======================
   COMPONENT
======================= */

export default function HodDashboardPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { switchRole } = useAuth();

  const [stats, setStats] = useState<DashboardStats>({
    teacherCount: 0,
    pendingApprovals: 0,
    totalCourses: 0,
    totalFiles: 0,
    activityPercent: 0,
  });

  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [teachers, setTeachers] = useState<FacultyMember[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [engagementData, setEngagementData] = useState<any[]>([]);
  const [courseBreakdown, setCourseBreakdown] = useState<any[]>([]);

  /* =======================
     LOAD DATA
  ======================= */

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [overview, performance, engagement] = await Promise.all([
        getOverview(),
        getFacultyPerformance(),
        getWeeklyEngagement()
      ]);

      // Set stats directly from overview/engagement
      setStats({
        teacherCount: overview.totalTeachers,
        totalCourses: overview.totalCourses,
        totalFiles: performance.reduce((acc: number, t: any) => acc + (t.totalUploads || 0), 0),
        pendingApprovals: overview.pendingApprovals,
        activityPercent: engagement.percentChange || overview.activityPercent || 0
      });

      setEngagementData(engagement.weeklyEngagementData || overview.weeklyEngagementData || []);
      setCourseBreakdown(overview.courseDistribution || []);
      setTeachers(performance || []);

      try {
        const approvalsRes = await authFetch("/api/hod/pending-approvals");
        if (approvalsRes.ok) {
          const approvalsData = await approvalsRes.json();
          setPendingApprovals(Array.isArray(approvalsData) ? approvalsData : []);
        }
      } catch { }

    } catch (error) {
      console.error("Failed to load dashboard data:", error);
      toast({
        title: "Error",
        description: "Failed to load some dashboard data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  /* =======================
     ROLE SWITCH HANDLER
  ======================= */

  const goToTeacherDashboard = () => {
    switchRole("TEACHER");
    navigate("/teacher/dashboard");
  };

  /* =======================
     CHART DATA
  ======================= */

  // handled via state from real API

  /* =======================
     KPI DATA
  ======================= */

  const kpiData = [
    {
      label: "Dept. Teachers",
      value: String(stats.teacherCount),
      change: "Faculty members",
      icon: User,
      color: "text-purple-600",
    },
    {
      label: "Pending Approvals",
      value: String(stats.pendingApprovals),
      change: "Requires review",
      icon: Shield,
      color: "text-orange-600",
    },
    {
      label: "Dept. Courses",
      value: String(stats.totalCourses),
      change: "Total active",
      icon: BookOpen,
      color: "text-blue-500",
    },
    {
      label: "Dept. Activity",
      value: stats.activityPercent + "%",
      change: "Weekly engagement",
      icon: BarChart2,
      color: "text-green-600",
    },
  ];

  /* =======================
     UI
  ======================= */

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Department Overview
          </h1>
          <p className="text-muted-foreground mt-1">
            Monitor your department's performance and operations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            className="bg-blue-600 hover:bg-blue-700 font-bold shadow-lg shadow-blue-100 transition-all active:scale-95"
            onClick={() => navigate("/hod/executive-reviews")}
          >
            <Shield className="h-4 w-4 mr-2" />
            {stats.pendingApprovals > 0
              ? `Review Pendings (${stats.pendingApprovals})`
              : "Executive Reviews"}
          </Button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {kpiData.map((stat) => (
          <KPICard key={stat.label} {...stat} />
        ))}
      </div>

      {/* CHARTS */}
      <div className="grid gap-6">
        <div className="grid gap-6 md:grid-cols-2">
          {/* Engagement Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Weekly Engagement
                <Badge variant={stats.activityPercent >= 0 ? "outline" : "destructive"}>
                  {stats.activityPercent >= 0 ? (
                    <TrendingUp className="h-3 w-3 mr-1 text-green-500" />
                  ) : (
                    <TrendingUp className="h-3 w-3 mr-1 rotate-180" />
                  )}
                  {stats.activityPercent >= 0 ? "+" : ""}{stats.activityPercent}%
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={engagementData}>
                    <defs>
                      <linearGradient id="hodEngagementGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.8} />
                        <stop offset="100%" stopColor="#7c3aed" stopOpacity={1} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.1} />
                    <XAxis
                      dataKey="name"
                      stroke="#888888"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      dy={10}
                    />
                    <YAxis
                      stroke="#888888"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      dx={-10}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(124, 58, 237, 0.05)', radius: 8 }}
                      contentStyle={{
                        backgroundColor: 'rgba(255, 255, 255, 0.9)',
                        backdropFilter: 'blur(8px)',
                        borderRadius: '12px',
                        border: '1px solid rgba(255,255,255,0.2)',
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                      }}
                    />
                    <Bar
                      dataKey="activity"
                      fill="url(#hodEngagementGradient)"
                      radius={[6, 6, 0, 0]}
                      barSize={32}
                      animationDuration={1500}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Course Distribution */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Course Breakdown
                <span className="text-sm text-muted-foreground">
                  {stats.totalCourses} Courses
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={courseBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={95}
                      dataKey="value"
                      paddingAngle={8}
                      stroke="none"
                      animationDuration={1500}
                    >
                      {(courseBreakdown || []).map((_, i) => (
                        <Cell
                          key={i}
                          fill={COLORS[i % COLORS.length]}
                          className="hover:opacity-80 transition-opacity cursor-pointer"
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(255, 255, 255, 0.9)',
                        backdropFilter: 'blur(8px)',
                        borderRadius: '12px',
                        border: '1px solid rgba(255,255,255,0.2)',
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                      }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      iconType="circle"
                      formatter={(value) => <span className="text-xs font-medium text-slate-600 uppercase tracking-tighter">{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* BOTTOM SECTION */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Top Faculty */}
          <Card>
            <CardHeader>
              <CardTitle>Faculty Members</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {teachers.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">
                  No faculty members found
                </p>
              ) : (
                teachers.slice(0, 5).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between border-b pb-3 last:border-0"
                  >
                    <div>
                      <p className="font-medium">{t.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.designation} • {t.role}
                      </p>
                    </div>
                    <Badge variant="outline">{t.role}</Badge>
                  </div>
                ))
              )}
              {teachers.length > 5 && (
                <Button
                  variant="link"
                  className="w-full"
                  onClick={() => navigate("/hod/department-faculty")}
                >
                  View all {teachers.length} faculty members
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Pending Approvals */}
          <Card>
            <CardHeader>
              <CardTitle className="flex justify-between">
                Pending Approvals
                <Badge className="bg-orange-500">
                  {pendingApprovals.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingApprovals.length === 0 ? (
                <div className="text-center py-4">
                  <Clock className="h-8 w-8 mx-auto text-green-500 mb-2" />
                  <p className="text-muted-foreground">No pending approvals</p>
                </div>
              ) : (
                pendingApprovals.slice(0, 4).map((a) => (
                  <div key={a.id} className="p-3 border rounded-lg">
                    <p className="font-medium text-sm">{a.courseTitle}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.courseCode} • {a.submittedDate?.split("T")[0]}
                    </p>
                  </div>
                ))
              )}
              {pendingApprovals.length > 4 && (
                <Button
                  variant="outline"
                  className="w-full font-bold border-slate-200 text-slate-600 hover:bg-slate-50"
                  onClick={() => navigate("/hod/executive-reviews")}
                >
                  Enter Executive Review Portal
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
