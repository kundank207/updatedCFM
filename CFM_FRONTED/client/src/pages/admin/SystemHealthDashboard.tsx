
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, AreaChart, Area, BarChart, Bar } from 'recharts';
import { Download, Database, Users, Server, Activity, ArrowLeft } from 'lucide-react';
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/api/adminApi";
import { formatBytes } from "@/lib/utils";
import { Link } from "react-router-dom";

const COLORS = ['#2563eb', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444'];

export default function SystemHealthDashboard() {
    const { data: health, isLoading: healthLoading } = useQuery({
        queryKey: ['adminHealth'],
        queryFn: adminApi.getSystemHealth
    });

    const { data: details, isLoading: detailsLoading } = useQuery({
        queryKey: ['adminHealthDetails'],
        queryFn: adminApi.getDetailedHealth
    });

    if (healthLoading || detailsLoading) return <div className="p-8 text-center text-muted-foreground">Loading system diagnostics...</div>;

    // Convert growth map to chart array
    const growthData = details?.userGrowthData ? Object.entries(details.userGrowthData).map(([name, uploads]) => ({ name, uploads })) : [];

    return (
        <div className="space-y-8 p-6 max-w-7xl mx-auto">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link to="/admin/dashboard">
                        <Button variant="ghost" size="icon">
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">System Health & Diagnostics</h1>
                        <p className="text-muted-foreground mt-1">Real-time performance metrics and system analysis.</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <Button variant="outline" onClick={() => adminApi.exportCSV()}>
                        <Download className="h-4 w-4 mr-2" /> Export CSV
                    </Button>
                    <Button className="bg-blue-600 hover:bg-blue-700" onClick={() => adminApi.exportPDF()}>
                        <Download className="h-4 w-4 mr-2" /> Generate PDF Report
                    </Button>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                <Card className="bg-blue-50/50 dark:bg-blue-950/10 border-blue-100 dark:border-blue-900">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-blue-600 dark:text-blue-400 flex items-center gap-2">
                            <Database className="h-4 w-4" /> Database
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{health?.database === 'UP' ? 'Connected' : 'Offline'}</div>
                        <p className="text-xs text-muted-foreground mt-1">Status: {health?.database}</p>
                    </CardContent>
                </Card>

                <Card className="bg-green-50/50 dark:bg-green-950/10 border-green-100 dark:border-green-900">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center gap-2">
                            <Users className="h-4 w-4" /> User Base
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{health?.activeUsers} / {health?.totalUsers}</div>
                        <p className="text-xs text-muted-foreground mt-1">Active / Total registered</p>
                    </CardContent>
                </Card>

                <Card className="bg-amber-50/50 dark:bg-amber-950/10 border-amber-100 dark:border-amber-900">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-amber-600 dark:text-amber-400 flex items-center gap-2">
                            <Server className="h-4 w-4" /> Storage Usage
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{health?.storageUsagePercent}%</div>
                        <div className="w-full bg-amber-200 dark:bg-amber-900/40 rounded-full h-1.5 mt-2">
                            <div className="bg-amber-600 h-1.5 rounded-full" style={{ width: `${health?.storageUsagePercent}%` }}></div>
                        </div>
                    </CardContent>
                </Card>

                <Card className={health?.database === 'UP' ? "bg-purple-50/50 dark:bg-purple-950/10 border-purple-100 dark:border-purple-900" : "bg-red-50/50 dark:bg-red-950/10 border-red-100 dark:border-red-900"}>
                    <CardHeader className="pb-2">
                        <CardTitle className={health?.database === 'UP' ? "text-sm font-medium text-purple-600 dark:text-purple-400 flex items-center gap-2" : "text-sm font-medium text-red-600 dark:text-red-400 flex items-center gap-2"}>
                            <Activity className="h-4 w-4" /> Performance
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{health?.database === 'UP' ? 'Optimized' : 'Degraded'}</div>
                        <p className="text-xs text-muted-foreground mt-1">{health?.database === 'UP' ? 'System operating within normal parameters' : 'Connectivity issues detected'}</p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Registration & Activity Growth</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={growthData}>
                                <defs>
                                    <linearGradient id="growthBarGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.8} />
                                        <stop offset="100%" stopColor="#2563eb" stopOpacity={1} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.1} />
                                <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} dy={10} />
                                <YAxis fontSize={12} tickLine={false} axisLine={false} dx={-10} />
                                <Tooltip
                                    cursor={{ fill: 'rgba(59, 130, 246, 0.05)', radius: 8 }}
                                    contentStyle={{
                                        backgroundColor: 'rgba(255, 255, 255, 0.9)',
                                        backdropFilter: 'blur(8px)',
                                        borderRadius: '12px',
                                        border: '1px solid rgba(255,255,255,0.2)',
                                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'
                                    }}
                                />
                                <Bar
                                    dataKey="uploads"
                                    fill="url(#growthBarGradient)"
                                    radius={[6, 6, 0, 0]}
                                    barSize={40}
                                    animationDuration={1500}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Content Distribution</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={details?.fileTypeDistribution || []}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={80}
                                    outerRadius={105}
                                    dataKey="value"
                                    nameKey="name"
                                    paddingAngle={8}
                                    stroke="none"
                                    animationDuration={1500}
                                >
                                    {(details?.fileTypeDistribution || []).map((_: any, index: number) => (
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
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>System Activity Timeline</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-8 relative before:absolute before:inset-0 before:left-2 before:w-0.5 before:bg-muted py-2">
                        {details?.recentSystemActivities?.map((activity: any) => (
                            <div key={activity.id} className="relative pl-8">
                                <div className="absolute left-0 top-1.5 w-4 h-4 rounded-full border-2 border-background bg-blue-600"></div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-sm">{activity.action}</span>
                                        <Badge variant="outline" className="text-[10px]">{activity.targetType}</Badge>
                                        <span className="text-xs text-muted-foreground ml-auto">{new Date(activity.createdAt).toLocaleString()}</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">{activity.details}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
