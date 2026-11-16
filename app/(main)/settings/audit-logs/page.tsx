"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";

import PageHeader from "@/app/_components/PageHeader";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Shield } from "lucide-react";

// Same sticky column header as the other listing pages (see DataTable).
const STICKY_HEAD = "sticky top-0 z-20 bg-cyan-200 shadow-[0_1px_2px_0_rgb(0_0_0/0.12)]";

export default function AuditLogsPage() {
  const { data: session } = useSession();
  const isSysAdmin = session?.user?.role === "SYS_ADMIN" || session?.user?.role === "ADMIN";
  const isAdmin = session?.user?.role === "ADMIN";
  const orgId = session?.user?.orgId || "";

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await fetch(`/api/activity-log?orgId=${orgId}`);
        const data = await res.json();
        setLogs(data.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    if (isSysAdmin || isAdmin) fetchLogs();
  }, [isSysAdmin, isAdmin, orgId]);

  if (!isSysAdmin && !isAdmin) {
    return (
      <div className="space-y-4 px-0 md:px-3 lg:px-4">
        <PageHeader title="Audit Logs" />
        <div className="text-center py-12 text-slate-500">
          You do not have permission to access this page.
        </div>
      </div>
    );
  }

  return (
    // Fills the visible area under the NavBar: header stays put, only the table scrolls.
    <div className="flex h-[calc(100dvh-4rem)] min-h-[26rem] flex-col gap-4 px-0 pb-3 md:px-3 lg:px-4">
      <PageHeader title="Audit Logs" />

      <Card className="min-h-0">
        <CardHeader className="shrink-0">
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-cyan-700" />
            System Activity Logs
          </CardTitle>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-col">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-md border">
            <Table containerClassName="min-h-0 overflow-y-auto">
              <TableHeader className="bg-cyan-200">
                <TableRow>
                  <TableHead className={STICKY_HEAD}>Date</TableHead>
                  <TableHead className={STICKY_HEAD}>Activity</TableHead>
                  <TableHead className={STICKY_HEAD}>Description</TableHead>
                  <TableHead className={STICKY_HEAD}>Entity</TableHead>
                  <TableHead className={STICKY_HEAD}>User</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center py-6"
                    >
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : logs.length > 0 ? (
                  logs.map((log) => (
                    <TableRow key={log._id}>
                      <TableCell>
                        {new Date(log.date).toLocaleString()}
                      </TableCell>
                      <TableCell>{log.activity}</TableCell>
                      <TableCell className="max-w-[300px] truncate">
                        {log.description}
                      </TableCell>
                      <TableCell>{log.entity}</TableCell>
                      <TableCell>{log.username || "-"}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center py-6 text-slate-500"
                    >
                      No audit logs found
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