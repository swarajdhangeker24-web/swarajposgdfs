import { useState } from "react";
import { useGetDailyReport, useGetMonthlyReport, useGetGstReport } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { format } from "date-fns";
import { CalendarIcon, TrendingUp, FileText, IndianRupee } from "lucide-react";

export default function Reports() {
  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = String(new Date().getMonth() + 1).padStart(2, "0");
  const currentYear = new Date().getFullYear();

  const [dailyDate, setDailyDate] = useState(today);
  const [monthYear, setMonthYear] = useState({ month: currentMonth, year: currentYear });

  const { data: dailyReport, isLoading: loadingDaily } = useGetDailyReport({ date: dailyDate });
  const { data: monthlyReport, isLoading: loadingMonthly } = useGetMonthlyReport({
    month: monthYear.month,
    year: monthYear.year,
  });
  const { data: gstReport, isLoading: loadingGst } = useGetGstReport({
    month: monthYear.month,
    year: monthYear.year,
  });

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  return (
    <div className="flex-1 h-full overflow-y-auto p-8 bg-muted/20">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground mt-1">Sales, revenue, and GST reports</p>
        </div>

        <Tabs defaultValue="daily">
          <TabsList className="bg-card border shadow-sm">
            <TabsTrigger value="daily">Daily Report</TabsTrigger>
            <TabsTrigger value="monthly">Monthly Report</TabsTrigger>
            <TabsTrigger value="gst">GST Report</TabsTrigger>
          </TabsList>

          {/* Daily Report */}
          <TabsContent value="daily" className="mt-6 space-y-6">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                <input
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  className="border rounded-lg px-3 py-2 bg-card text-sm shadow-sm"
                  data-testid="input-daily-date"
                />
              </div>
            </div>

            {loadingDaily ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
              </div>
            ) : dailyReport ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <StatCard label="Total Sales" value={`₹${dailyReport.totalSales.toLocaleString()}`} icon={IndianRupee} highlight />
                  <StatCard label="Invoices" value={String(dailyReport.totalInvoices)} icon={FileText} />
                  <StatCard label="GST Collected" value={`₹${dailyReport.gstCollected.toLocaleString()}`} icon={TrendingUp} />
                  <StatCard label="Cash Sales" value={`₹${dailyReport.cashSales.toLocaleString()}`} icon={IndianRupee} />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Card className="p-4 text-center shadow-sm">
                    <p className="text-xs text-muted-foreground mb-1">UPI</p>
                    <p className="font-bold text-lg">₹{dailyReport.upiSales.toLocaleString()}</p>
                  </Card>
                  <Card className="p-4 text-center shadow-sm">
                    <p className="text-xs text-muted-foreground mb-1">Card</p>
                    <p className="font-bold text-lg">₹{dailyReport.cardSales.toLocaleString()}</p>
                  </Card>
                  <Card className="p-4 text-center shadow-sm">
                    <p className="text-xs text-muted-foreground mb-1">Online</p>
                    <p className="font-bold text-lg">₹{dailyReport.onlineSales.toLocaleString()}</p>
                  </Card>
                </div>
                <Card className="shadow-sm">
                  <CardHeader><CardTitle className="text-base">Invoices for {format(new Date(dailyDate), "dd MMM yyyy")}</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Invoice No.</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead>Payment</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dailyReport.invoices.length === 0 ? (
                          <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No invoices for this date.</TableCell></TableRow>
                        ) : dailyReport.invoices.map((inv: any) => (
                          <TableRow key={inv.id}>
                            <TableCell className="font-mono font-semibold text-primary">{inv.invoiceNumber}</TableCell>
                            <TableCell>{inv.customerName}</TableCell>
                            <TableCell><Badge variant="outline" className="text-xs capitalize">{inv.paymentMode}</Badge></TableCell>
                            <TableCell className="text-right font-bold">₹{inv.grandTotal.toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            ) : null}
          </TabsContent>

          {/* Monthly Report */}
          <TabsContent value="monthly" className="mt-6 space-y-6">
            <div className="flex items-center gap-3">
              <select
                value={monthYear.month}
                onChange={(e) => setMonthYear((p) => ({ ...p, month: e.target.value }))}
                className="border rounded-lg px-3 py-2 bg-card text-sm shadow-sm"
                data-testid="select-report-month"
              >
                {monthNames.map((name, idx) => (
                  <option key={idx} value={String(idx + 1).padStart(2, "0")}>{name}</option>
                ))}
              </select>
              <input
                type="number"
                value={monthYear.year}
                onChange={(e) => setMonthYear((p) => ({ ...p, year: parseInt(e.target.value) }))}
                className="border rounded-lg px-3 py-2 bg-card text-sm shadow-sm w-24"
                data-testid="input-report-year"
              />
            </div>

            {loadingMonthly ? (
              <Skeleton className="h-64 rounded-xl" />
            ) : monthlyReport ? (
              <>
                <div className="grid grid-cols-3 gap-4">
                  <StatCard label="Total Revenue" value={`₹${monthlyReport.totalSales.toLocaleString()}`} icon={IndianRupee} highlight />
                  <StatCard label="Total Invoices" value={String(monthlyReport.totalInvoices)} icon={FileText} />
                  <StatCard label="GST Collected" value={`₹${monthlyReport.gstCollected.toLocaleString()}`} icon={TrendingUp} />
                </div>
                <Card className="shadow-sm">
                  <CardHeader><CardTitle className="text-base">Daily Revenue Trend</CardTitle></CardHeader>
                  <CardContent className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyReport.dailyBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                        <XAxis dataKey="date" tickFormatter={(v) => format(new Date(v), "dd")} axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                        <YAxis tickFormatter={(v) => `₹${v/1000}k`} axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => [`₹${v.toLocaleString()}`, "Revenue"]} labelFormatter={(l) => format(new Date(l), "dd MMM")} contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)" }} />
                        <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </>
            ) : null}
          </TabsContent>

          {/* GST Report */}
          <TabsContent value="gst" className="mt-6 space-y-6">
            <div className="flex items-center gap-3">
              <select
                value={monthYear.month}
                onChange={(e) => setMonthYear((p) => ({ ...p, month: e.target.value }))}
                className="border rounded-lg px-3 py-2 bg-card text-sm shadow-sm"
              >
                {monthNames.map((name, idx) => (
                  <option key={idx} value={String(idx + 1).padStart(2, "0")}>{name}</option>
                ))}
              </select>
              <input
                type="number"
                value={monthYear.year}
                onChange={(e) => setMonthYear((p) => ({ ...p, year: parseInt(e.target.value) }))}
                className="border rounded-lg px-3 py-2 bg-card text-sm shadow-sm w-24"
              />
            </div>

            {loadingGst ? (
              <Skeleton className="h-64 rounded-xl" />
            ) : gstReport ? (
              <>
                <div className="grid grid-cols-3 gap-4">
                  <StatCard label="Taxable Amount" value={`₹${gstReport.totalTaxableAmount.toLocaleString()}`} icon={IndianRupee} />
                  <StatCard label="Total GST" value={`₹${gstReport.totalGst.toLocaleString()}`} icon={TrendingUp} highlight />
                  <StatCard label="Total Invoices" value={String(gstReport.invoices.length)} icon={FileText} />
                </div>
                <Card className="shadow-sm">
                  <CardHeader><CardTitle className="text-base">GST Breakdown by Rate</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>GST Rate</TableHead>
                          <TableHead className="text-right">Taxable Amount</TableHead>
                          <TableHead className="text-right">GST Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {gstReport.gstByRate.map((row: any) => (
                          <TableRow key={row.rate}>
                            <TableCell><Badge variant="outline">{row.rate}%</Badge></TableCell>
                            <TableCell className="text-right">₹{row.taxableAmount.toLocaleString()}</TableCell>
                            <TableCell className="text-right font-bold">₹{row.gstAmount.toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </>
            ) : null}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, highlight }: { label: string; value: string; icon: any; highlight?: boolean }) {
  return (
    <Card className={`shadow-sm ${highlight ? "border-primary/30 bg-primary/5" : ""}`}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm text-muted-foreground">{label}</p>
          <Icon className={`h-4 w-4 ${highlight ? "text-primary" : "text-muted-foreground"}`} />
        </div>
        <p className={`text-2xl font-bold ${highlight ? "text-primary" : "text-foreground"}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
