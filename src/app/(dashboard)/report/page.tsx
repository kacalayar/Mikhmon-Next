"use client";

import { useEffect, useState, useMemo } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { DollarSign } from "lucide-react";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { DataTable } from "@/components/ui/data-table";
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header";
import { escapeHtml } from "@/lib/utils";

interface SaleRecord {
  id: string;
  name: string;
  date: string;
  time: string;
  username: string;
  profile: string;
  comment: string;
  price: string;
}

const monthNames = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const monthFull = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function ReportPage() {
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchMode, setSearchMode] = useState<"daily" | "monthly">("monthly");
  const [day, setDay] = useState(
    new Date().getDate().toString().padStart(2, "0"),
  );
  const [monthIdx, setMonthIdx] = useState(new Date().getMonth().toString());
  const [year, setYear] = useState(new Date().getFullYear().toString());

  const [filterParams, setFilterParams] = useState<{
    idhr?: string;
    idbl?: string;
    tick: number;
  }>(() => ({
    idbl: `${monthNames[new Date().getMonth()]}${new Date().getFullYear()}`,
    tick: 0,
  }));

  function loadSales(idhr?: string, idbl?: string) {
    setLoading(true);
    setFilterParams((prev) => ({ idhr, idbl, tick: prev.tick + 1 }));
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        let url = "/api/report/selling";
        if (filterParams.idhr) url += `?idhr=${filterParams.idhr}`;
        else if (filterParams.idbl) url += `?idbl=${filterParams.idbl}`;
        const res = await fetch(url);
        const data = await res.json();
        if (active && data.success) setSales(data.data);
      } catch (error) {
        console.error("Failed to load sales:", error);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [filterParams]);

  function handleFilter() {
    if (searchMode === "daily") {
      loadSales(`${monthNames[parseInt(monthIdx)]}/${day}/${year}`);
    } else {
      loadSales(undefined, `${monthNames[parseInt(monthIdx)]}${year}`);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete filtered records?")) return;
    try {
      let url = "/api/report/selling";
      if (searchMode === "daily")
        url += `?idhr=${monthNames[parseInt(monthIdx)]}/${day}/${year}`;
      else url += `?idbl=${monthNames[parseInt(monthIdx)]}${year}`;
      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        toast.success("Deleted");
        loadSales();
      } else toast.error(data.error || "Failed");
    } catch {
      toast.error("Failed to delete");
    }
  }

  const totalPrice = useMemo(
    () => sales.reduce((sum, s) => sum + parseInt(s.price || "0"), 0),
    [sales],
  );

  function printReport() {
    const win = window.open("", "_blank");
    if (!win) {
      toast.error("Please allow popups to print");
      return;
    }
    const rowsHtml = sales
      .map(
        (s, i) => `<tr>
          <td>${i + 1}</td>
          <td>${escapeHtml(s.date)}</td>
          <td>${escapeHtml(s.time)}</td>
          <td>${escapeHtml(s.username)}</td>
          <td>${escapeHtml(s.profile)}</td>
          <td>${escapeHtml(s.comment)}</td>
          <td style="text-align:right">${escapeHtml(s.price)}</td>
        </tr>`,
      )
      .join("");
    win.document.write(`<!DOCTYPE html><html><head><title>Selling Report</title>
      <style>body{font-family:Arial,sans-serif;font-size:12px;padding:16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px;text-align:left}h2{margin-bottom:8px}</style>
      </head><body>
      <h2>Selling Report ${escapeHtml(monthFull[parseInt(monthIdx)])} ${escapeHtml(year)}</h2>
      <p>Total: Rp ${totalPrice.toLocaleString()} (${sales.length} records)</p>
      <table><thead><tr><th>Nr</th><th>Date</th><th>Time</th><th>Username</th><th>Profile</th><th>Comment</th><th style="text-align:right">Price</th></tr></thead>
      <tbody>${rowsHtml}</tbody></table>
      <script>window.onload=function(){window.print();}</script>
      </body></html>`);
    win.document.close();
  }

  function exportToCSV() {
    const rows = [
      ["Nr", "Date", "Time", "Username", "Profile", "Comment", "Price"],
      ...sales.map((s, i) => [
        i + 1,
        s.date,
        s.time,
        s.username,
        s.profile,
        s.comment,
        s.price,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `report-${monthNames[parseInt(monthIdx)]}${year}.csv`;
    a.click();
  }
  const columns: ColumnDef<SaleRecord>[] = useMemo(
    () => [
      {
        id: "nr",
        header: () => <div className="text-center">Nr</div>,
        cell: ({ row }) => <div className="text-center">{row.index + 1}</div>,
      },
      {
        accessorKey: "date",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Date" />
        ),
      },
      {
        accessorKey: "time",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Time" />
        ),
      },
      {
        accessorKey: "username",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Username" />
        ),
      },
      {
        accessorKey: "profile",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Profile" />
        ),
      },
      {
        accessorKey: "comment",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Comment" />
        ),
      },
      {
        accessorKey: "price",
        header: () => <div className="text-right">Price</div>,
        cell: ({ row }) => (
          <div className="text-right">{row.original.price}</div>
        ),
      },
    ],
    [],
  );

  if (loading)
    return <PageSkeleton rows={8} columns={6} showSearch showHeader />;

  const years = Array.from({ length: 10 }, (_, i) => (2020 + i).toString());
  const days = Array.from({ length: 31 }, (_, i) =>
    (i + 1).toString().padStart(2, "0"),
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          Selling Report {monthFull[parseInt(monthIdx)]} {year}
        </h1>
        <div className="text-right">
          <div className="text-sm text-muted-foreground">Total</div>
          <div className="text-2xl font-bold">
            Rp {totalPrice.toLocaleString()}
          </div>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Search</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4">
            <Button
              variant={searchMode === "daily" ? "default" : "outline"}
              onClick={() => setSearchMode("daily")}
            >
              Day
            </Button>
            <Button
              variant={searchMode === "monthly" ? "default" : "outline"}
              onClick={() => setSearchMode("monthly")}
            >
              Monthly
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {searchMode === "daily" && (
              <div className="space-y-2">
                <Label>Day</Label>
                <Select value={day} onValueChange={setDay}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {days.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>Month</Label>
              <Select value={monthIdx} onValueChange={setMonthIdx}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {monthFull.map((m, i) => (
                    <SelectItem key={i} value={i.toString()}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Year</Label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y} value={y}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleFilter}>Filter</Button>
            <Button variant="outline" onClick={exportToCSV}>
              CSV
            </Button>
            <Button variant="outline" onClick={printReport}>
              Print
            </Button>
            <Button variant="outline" onClick={() => loadSales()}>
              All
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete data
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Selling Report
            </CardTitle>
            <div className="text-sm text-muted-foreground">
              {sales.length} records
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={sales}
            searchPlaceholder="Search..."
          />
        </CardContent>
      </Card>
    </div>
  );
}
