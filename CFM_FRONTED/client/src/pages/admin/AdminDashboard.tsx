
import { KPICard } from "@/components/dashboard/KPICard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, AreaChart, Area } from 'recharts';
import { AlertCircle, TrendingUp, Users, Database, Settings } from 'lucide-react';
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/api/adminApi";
import { formatBytes } from "@/lib/utils";
import { Link } from "react-router-dom";



const COLORS = ['#6366f1', '#8b5cf6', '#d946ef', '#f43f5e'];

export default function AdminDashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['adminStats'],
    queryFn: adminApi.getDashboardStats
  });

  const { data: growthData } = useQuery({
    queryKey: ['adminGrowth'],
    queryFn: adminApi.getGrowthStats
  });

  const { data: activityLogs } = useQuery({
    queryKey: ['adminActivity'],
    queryFn: adminApi.getActivityLogs
  });

  const { data: distributionData } = useQuery({
    queryKey: ['adminDistribution'],
    queryFn: adminApi.getDistributionStats
  });

  const { data: healthData } = useQuery({
    queryKey: ['adminHealth'],
    queryFn: adminApi.getSystemHealth
  });

  const kpiStats = [
    { label: "Total Users", value: (stats?.totalUsers || 0).toString(), icon: Users, color: "blue" },
    { label: "Total Courses", value: (stats?.totalCourses || 0).toString(), icon: TrendingUp, color: "green" },
    { label: "Total Files", value: (stats?.totalDocuments || 0).toString(), icon: AlertCircle, color: "orange" },
    { label: "Storage Used", value: formatBytes(stats?.totalStorageUsed || 0), icon: Database, color: "purple" },
  ];

  if (statsLoading) return <div className="p-8 text-center text-muted-foreground italic">Syncing with live system data...</div>;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Administration</h1>
          <p className="text-muted-foreground mt-2">Monitor platform health, users, and storage in real-time.</p>
        </div>
        <Link to="/admin/settings">
          <Button className="bg-blue-600 hover:bg-blue-700"><Settings className="h-4 w-4 mr-2" /> System Settings</Button>
        </Link>
      </div>

      {/* Admin KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {kpiStats.map((stat) => (
          <KPICard key={stat.label} {...stat} />
        ))}
      </div>

      <div className="grid gap-6">
        {/* Top Row: Charts */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* System Growth Area Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>System Growth Trends</span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-indigo-600 bg-indigo-50 border-indigo-100 flex items-center gap-1.5 px-2.5 py-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></div>
                    Live Analytics
                  </Badge>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px] w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={growthData || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                        <stop offset="50%" stopColor="#6366f1" stopOpacity={0.1} />
                        <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.08} />
                    <XAxis
                      dataKey="name"
                      stroke="#94a3b8"
                      fontSize={11}
                      fontWeight={500}
                      tickLine={false}
                      axisLine={false}
                      dy={15}
                    />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={11}
                      fontWeight={500}
                      tickLine={false}
                      axisLine={false}
                      dx={-5}
                    />
                    <Tooltip
                      cursor={{ stroke: '#6366f1', strokeWidth: 1, strokeDasharray: '4 4' }}
                      contentStyle={{
                        backgroundColor: 'rgba(255, 255, 255, 0.95)',
                        backdropFilter: 'blur(12px)',
                        borderRadius: '16px',
                        border: '1px solid rgba(79, 70, 229, 0.1)',
                        boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
                        padding: '12px'
                      }}
                      itemStyle={{ color: '#4338ca', fontWeight: 700, fontSize: '14px' }}
                      labelStyle={{ color: '#64748b', marginBottom: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="uploads"
                      stroke="#4f46e5"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorGrowth)"
                      activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2, fill: '#4f46e5', boxShadow: '0 0 10px rgba(79, 70, 229, 0.5)' }}
                      dot={{ r: 4, fill: '#fff', stroke: '#4f46e5', strokeWidth: 2 }}
                      animationDuration={1500}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* File Distribution */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Content Distribution</span>
                <Badge variant="outline" className="text-purple-600 bg-purple-50">{stats?.totalDocuments || 0} Entities tracked</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionData || []}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={95}
                      paddingAngle={8}
                      dataKey="value"
                      animationBegin={0}
                      animationDuration={1500}
                      stroke="none"
                    >
                      {(distributionData || []).map((_: any, index: number) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % COLORS.length]}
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

        {/* Bottom Row: Audit Logs + System Health */}
        <div className="grid gap-6 md:grid-cols-3">
          {/* Recent Activity Log */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Recent System Activity</span>
                <Link to="/admin/activity">
                  <Button variant="ghost" size="sm">View All Logs</Button>
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                {activityLogs?.slice(0, 12).map((log: any) => (
                  <div key={log.id} className="flex items-start gap-3 pb-3 border-b last:border-0 hover:bg-slate-50/50 transition-colors p-1 rounded-md">
                    <div className="flex-shrink-0 w-2 h-2 rounded-full mt-2 bg-blue-600 animate-pulse"></div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate text-slate-800">{log.actor}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className={
                          log.action?.includes('Deleted') ? 'bg-red-50 text-red-700 border-red-100' :
                            log.action?.includes('Approved') || log.action?.includes('Registration') ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                              'bg-blue-50 text-blue-700 border-blue-100'
                        }>
                          {log.action}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{log.timestamp}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">{log.details}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* System Health Status */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">System Health & Infrastructure</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-blue-600" />
                    <span className="text-sm font-medium">Database Node</span>
                  </div>
                  <Badge variant="outline" className={healthData?.database === 'UP' ? "text-green-700 font-bold" : "text-red-700 font-bold"}>
                    {healthData?.database === 'UP' ? "Online" : "Down"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-medium">Active Sessions</span>
                  </div>
                  <Badge variant="outline" className="text-green-700 font-bold">{stats?.activeUsers || 0} Registered</Badge>
                </div>

                <div className="flex items-center justify-between p-3 bg-amber-50 dark:bg-amber-950/20 rounded-lg">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-amber-600" />
                    <span className="text-sm font-medium">Storage Capacity</span>
                  </div>
                  <Badge variant="outline" className="text-amber-700 font-bold">{healthData?.storageUsagePercent || 0}% Vol.</Badge>
                </div>
              </div>

              <Link to="/admin/system-health">
                <Button variant="outline" className="w-full">System Diagnostics</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
