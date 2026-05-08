import { useGetDashboardSummary, useGetRevenueChart, useGetTopProducts, useGetRecentInvoices, useGetLowStockAlerts } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IndianRupee, FileText, Package, Users, AlertTriangle } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary();
  const { data: chartData, isLoading: isLoadingChart } = useGetRevenueChart();
  const { data: topProducts, isLoading: isLoadingProducts } = useGetTopProducts();
  const { data: lowStock, isLoading: isLoadingStock } = useGetLowStockAlerts();

  return (
    <div className="flex-1 h-full overflow-y-auto p-8 bg-muted/20">
      <div className="flex flex-col space-y-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
            <p className="text-muted-foreground mt-1">Overview of your store's performance</p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Today's Sales"
            value={summary ? `₹${summary.todaySales.toLocaleString()}` : null}
            icon={IndianRupee}
            loading={isLoadingSummary}
            className="bg-primary text-primary-foreground"
          />
          <StatCard
            title="Today's Invoices"
            value={summary?.todayInvoices.toLocaleString() || null}
            icon={FileText}
            loading={isLoadingSummary}
          />
          <StatCard
            title="Monthly Revenue"
            value={summary ? `₹${summary.monthSales.toLocaleString()}` : null}
            icon={IndianRupee}
            loading={isLoadingSummary}
          />
          <StatCard
            title="Pending Payments"
            value={summary ? `₹${summary.pendingAmount.toLocaleString()}` : null}
            icon={AlertTriangle}
            loading={isLoadingSummary}
            className="border-accent text-accent-foreground"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-7">
          <Card className="col-span-4 shadow-sm border-white/50 backdrop-blur-xl">
            <CardHeader>
              <CardTitle>Revenue Trend (Last 30 Days)</CardTitle>
            </CardHeader>
            <CardContent className="h-[300px]">
              {isLoadingChart ? (
                <Skeleton className="w-full h-full rounded-xl" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(val) => format(new Date(val), 'MMM dd')}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: 'hsl(var(--muted-foreground))' }}
                      dy={10}
                    />
                    <YAxis 
                      tickFormatter={(val) => `₹${val/1000}k`}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: 'hsl(var(--muted-foreground))' }}
                      dx={-10}
                    />
                    <Tooltip 
                      formatter={(value: number) => [`₹${value.toLocaleString()}`, "Revenue"]}
                      labelFormatter={(label) => format(new Date(label), 'MMM dd, yyyy')}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card className="col-span-3 shadow-sm border-white/50 backdrop-blur-xl">
            <CardHeader>
              <CardTitle>Top Selling Products</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingProducts ? (
                <div className="space-y-4">
                  {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : (
                <div className="space-y-4">
                  {topProducts?.slice(0, 5).map((product, idx) => (
                    <div key={product.productId} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-sm">
                          {idx + 1}
                        </div>
                        <div>
                          <p className="text-sm font-medium">{product.productName}</p>
                          <p className="text-xs text-muted-foreground">{product.totalSold} units sold</p>
                        </div>
                      </div>
                      <div className="font-semibold">
                        ₹{product.totalRevenue.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="shadow-sm border-destructive/20 bg-destructive/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-destructive flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Low Stock Alerts
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingStock ? (
                <Skeleton className="h-32 w-full" />
              ) : lowStock && lowStock.length > 0 ? (
                <div className="space-y-3">
                  {lowStock.map(item => (
                    <div key={item.id} className="flex justify-between items-center bg-background/50 p-3 rounded-lg border border-destructive/10">
                      <div>
                        <p className="font-medium text-sm">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.category}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-destructive font-bold">{item.stock} {item.unit}</p>
                        <p className="text-xs text-muted-foreground">Threshold: {item.lowStockThreshold}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-muted-foreground text-sm">
                  All products are adequately stocked.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, loading, className = "" }: { title: string, value: string | null, icon: any, loading?: boolean, className?: string }) {
  return (
    <Card className={`shadow-sm overflow-hidden border-white/50 backdrop-blur-xl ${className}`}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between space-y-0">
          <p className="text-sm font-medium tracking-tight">{title}</p>
          <Icon className="h-4 w-4 opacity-70" />
        </div>
        <div className="mt-4 flex items-baseline">
          {loading ? (
            <Skeleton className="h-8 w-24" />
          ) : (
            <h2 className="text-3xl font-bold tracking-tight">{value}</h2>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
