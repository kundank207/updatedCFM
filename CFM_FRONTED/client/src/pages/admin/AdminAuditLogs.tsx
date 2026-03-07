import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, Filter, Loader2, Calendar } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { authFetch } from "@/utils/authFetch";
import { toast } from "sonner";
import { useState } from "react";

export default function AdminAuditLogsPage() {
  const [searchTerm, setSearchTerm] = useState("");

  const { data: logs, isLoading } = useQuery({
    queryKey: ["admin", "audit-logs"],
    queryFn: async () => {
      const res = await authFetch("/api/admin/dashboard/activity");
      if (!res.ok) throw new Error("Failed to fetch logs");
      return res.json();
    }
  });

  const filteredLogs = logs?.filter((log: any) =>
    log.actor.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.details.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const exportCSV = () => {
    try {
      if (!logs || logs.length === 0) {
        toast.error("No data available to export");
        return;
      }

      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent += "Timestamp,Actor,Action,Details\n";

      logs.forEach((log: any) => {
        const row = [
          `"${log.timestamp}"`,
          `"${log.actor}"`,
          `"${log.action}"`,
          `"${log.details.replace(/"/g, '""')}"`
        ].join(",");
        csvContent += row + "\n";
      });

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `System_Audit_Logs_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Audit logs exported to CSV");
    } catch (err) {
      toast.error("Failed to export logs");
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 font-medium text-muted-foreground">Retrieving system activity...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">System Audit Logs</h1>
          <p className="text-muted-foreground mt-1">Real-time surveillance of system events and administrative actions.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={exportCSV} className="hover:bg-slate-50">
            <DownloadIcon className="mr-2 h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      <Card className="border-none shadow-xl shadow-slate-200/50 bg-white/80 backdrop-blur-md">
        <CardHeader className="pb-0">
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                className="pl-10 bg-slate-50/50 border-slate-100 focus:bg-white transition-all ring-offset-0 focus-visible:ring-1 focus-visible:ring-slate-300"
                placeholder="Filter by actor, action or event details..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="bg-white border-slate-200 text-slate-600 hover:text-slate-900">
                <Filter className="mr-2 h-3.5 w-3.5" /> All Events
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="mt-6">
          <div className="rounded-xl border border-slate-100 overflow-hidden bg-white">
            <Table>
              <TableHeader className="bg-slate-50/50">
                <TableRow className="hover:bg-transparent border-slate-100">
                  <TableHead className="w-[180px] font-bold text-slate-700 py-4">Timestamp</TableHead>
                  <TableHead className="w-[150px] font-bold text-slate-700">Actor</TableHead>
                  <TableHead className="w-[150px] font-bold text-slate-700">Action Type</TableHead>
                  <TableHead className="font-bold text-slate-700">Event Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs && filteredLogs.length > 0 ? (
                  filteredLogs.map((log: any) => (
                    <TableRow key={log.id} className="hover:bg-slate-50/30 border-slate-100 transition-colors">
                      <TableCell className="font-medium text-slate-500 text-xs">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3 w-3 opacity-40" />
                          {log.timestamp}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-7 w-7 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-600 uppercase">
                            {log.actor.substring(0, 2)}
                          </div>
                          <span className="font-semibold text-slate-700">{log.actor}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={
                          log.action.includes("Deleted") || log.action.includes("Rejected") ? "border-rose-100 bg-rose-50 text-rose-700" :
                            log.action.includes("Approved") || log.action.includes("Registration") ? "border-emerald-100 bg-emerald-50 text-emerald-700" :
                              "border-sky-100 bg-sky-50 text-sky-700"
                        }>
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-600 text-sm leading-relaxed max-w-[400px]">
                        {log.details}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="h-32 text-center text-muted-foreground bg-slate-50/20">
                      <p className="font-medium">No activity records match your search criteria.</p>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DownloadIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  )
}
