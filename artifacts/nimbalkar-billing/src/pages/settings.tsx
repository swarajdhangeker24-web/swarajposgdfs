import { useEffect } from "react";
import { useGetSettings, useUpdateSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Building2, Phone, Mail, Hash, CreditCard, Printer, Save } from "lucide-react";

const settingsSchema = z.object({
  businessName: z.string().min(1, "Business name is required"),
  address: z.string().min(1, "Address is required"),
  phone: z.string().min(1, "Phone is required"),
  email: z.string().email().optional().or(z.literal("")),
  gstNumber: z.string().optional().or(z.literal("")),
  paymentUpiId: z.string().optional().or(z.literal("")),
  paymentLink: z.string().optional().or(z.literal("")),
  invoicePrefix: z.string().min(1, "Prefix is required").max(5),
  thermalPrinterWidth: z.enum(["58mm", "80mm"]),
});

type SettingsForm = z.infer<typeof settingsSchema>;

export default function Settings() {
  const { data: settings, isLoading } = useGetSettings();
  const updateSettings = useUpdateSettings();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      businessName: "",
      address: "",
      phone: "",
      email: "",
      gstNumber: "",
      paymentUpiId: "",
      paymentLink: "",
      invoicePrefix: "NF",
      thermalPrinterWidth: "80mm",
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        businessName: settings.businessName,
        address: settings.address,
        phone: settings.phone,
        email: settings.email ?? "",
        gstNumber: settings.gstNumber ?? "",
        paymentUpiId: settings.paymentUpiId ?? "",
        paymentLink: settings.paymentLink ?? "",
        invoicePrefix: settings.invoicePrefix,
        thermalPrinterWidth: settings.thermalPrinterWidth as "58mm" | "80mm",
      });
    }
  }, [settings]);

  const onSubmit = (data: SettingsForm) => {
    updateSettings.mutate(
      {
        data: {
          businessName: data.businessName,
          address: data.address,
          phone: data.phone,
          email: data.email || undefined,
          gstNumber: data.gstNumber || undefined,
          paymentUpiId: data.paymentUpiId || undefined,
          paymentLink: data.paymentLink || undefined,
          invoicePrefix: data.invoicePrefix,
          thermalPrinterWidth: data.thermalPrinterWidth,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Settings saved", description: "Your settings have been updated." });
          queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
        },
        onError: () => toast({ title: "Failed to save settings", variant: "destructive" }),
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex-1 h-full overflow-y-auto p-8 bg-muted/20">
        <div className="max-w-3xl mx-auto space-y-6">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 h-full overflow-y-auto p-8 bg-muted/20">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">Configure your business and billing preferences</p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Business Info */}
            <Card className="shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" />
                  Business Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField control={form.control} name="businessName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Name</FormLabel>
                    <FormControl><Input {...field} data-testid="input-business-name" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="address" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl><Input type="email" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="gstNumber" render={({ field }) => (
                  <FormItem>
                    <FormLabel>GST Number</FormLabel>
                    <FormControl><Input {...field} placeholder="27AABCN1234A1Z5" className="font-mono" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </CardContent>
            </Card>

            {/* Payment Settings */}
            <Card className="shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" />
                  Payment Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField control={form.control} name="paymentUpiId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>UPI ID</FormLabel>
                    <FormControl><Input {...field} placeholder="yourstore@paytm" className="font-mono" data-testid="input-upi-id" /></FormControl>
                    <FormDescription>Used to generate QR codes for invoice payments</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="paymentLink" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Link (optional)</FormLabel>
                    <FormControl><Input {...field} placeholder="https://pay.example.com/link" /></FormControl>
                    <FormDescription>Override UPI QR with a custom payment link</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />
              </CardContent>
            </Card>

            {/* Billing Settings */}
            <Card className="shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-base flex items-center gap-2">
                  <Printer className="h-4 w-4 text-primary" />
                  Billing & Printing
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField control={form.control} name="invoicePrefix" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Invoice Prefix</FormLabel>
                    <FormControl><Input {...field} placeholder="NF" className="w-32 font-mono uppercase" maxLength={5} data-testid="input-invoice-prefix" /></FormControl>
                    <FormDescription>Invoices will be numbered like NF-00001</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="thermalPrinterWidth" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Thermal Printer Width</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="w-40" data-testid="select-printer-width">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="58mm">58mm (Narrow)</SelectItem>
                        <SelectItem value="80mm">80mm (Wide)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>Select your thermal printer paper width</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button type="submit" disabled={updateSettings.isPending} className="shadow-sm px-8" data-testid="button-save-settings">
                <Save className="h-4 w-4 mr-2" />
                {updateSettings.isPending ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
