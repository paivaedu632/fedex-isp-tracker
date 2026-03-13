"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import { Driver } from "@/lib/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// --- ICONS ---
function LockIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function ShieldCheckIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function UserIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M8 2v4" /><path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
    </svg>
  );
}

function AlertTriangleIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" /><path d="M12 17h.01" />
    </svg>
  );
}

function CheckCircleIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  );
}

function CreditCardIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" x2="22" y1="10" y2="10" />
    </svg>
  );
}

// --- HELPERS ---
function getDaysUntilExpiration(dateStr: string): number {
  const exp = new Date(dateStr);
  const now = new Date();
  return Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function getExpirationBadge(dateStr: string) {
  const days = getDaysUntilExpiration(dateStr);
  if (days < 0) {
    return (
      <Badge className="bg-red-500/15 text-red-400 border-red-500/30">
        EXPIRED ({Math.abs(days)}d ago)
      </Badge>
    );
  }
  if (days <= 30) {
    return (
      <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30">
        {days}d remaining
      </Badge>
    );
  }
  if (days <= 90) {
    return (
      <Badge className="bg-yellow-500/15 text-yellow-300 border-yellow-500/30">
        {days}d remaining
      </Badge>
    );
  }
  return (
    <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
      {days}d remaining
    </Badge>
  );
}

// --- TYPES ---
interface ISPData {
  subscription_status: string;
  dot_number: string;
  legal_name: string;
  driver_fitness_score: number | null;
}

interface DashboardResponse {
  isp: ISPData;
  drivers: Driver[];
}

interface PaywallResponse {
  error: string;
  message: string;
  checkout_url: string | null;
  data: ISPData;
}

// --- PAYWALL SCREEN ---
function PaywallScreen({ data, checkoutUrl }: { data: ISPData; checkoutUrl: string | null }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-lg w-full space-y-8">
        {/* Lock Animation */}
        <div className="text-center space-y-4">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center animate-pulse">
            <LockIcon className="w-10 h-10 text-red-400" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Compliance Dashboard Locked</h1>
          <p className="text-muted-foreground text-sm max-w-md mx-auto">
            Your FedEx Station Coordinator requires all ISPs to maintain active DOT Medical Card
            compliance tracking. Activate your account to view and manage your driver compliance status.
          </p>
        </div>

        {/* Company Info Card */}
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-6 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Company</span>
              <span className="text-sm font-medium">{data.legal_name}</span>
            </div>
            <Separator className="bg-border/30" />
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">DOT Number</span>
              <span className="text-sm font-mono">{data.dot_number}</span>
            </div>
            <Separator className="bg-border/30" />
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Status</span>
              <Badge className="bg-red-500/15 text-red-400 border-red-500/30">
                Inactive
              </Badge>
            </div>
            {data.driver_fitness_score !== null && (
              <>
                <Separator className="bg-border/30" />
                <div className="flex justify-between items-center">
                  <span className="text-xs text-muted-foreground uppercase tracking-wider">Driver Fitness BASIC</span>
                  <span className={`text-sm font-mono font-bold ${
                    data.driver_fitness_score >= 75
                      ? "text-red-400"
                      : data.driver_fitness_score >= 50
                      ? "text-amber-400"
                      : "text-emerald-400"
                  }`}>
                    {data.driver_fitness_score}%
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Pricing Card */}
        <Card className="bg-gradient-to-b from-card/80 to-card/40 border-orange-500/20 shadow-lg shadow-orange-500/5">
          <CardHeader className="text-center pb-2">
            <CardDescription className="text-xs uppercase tracking-wider text-orange-400">
              ISP Compliance Plan
            </CardDescription>
            <CardTitle className="text-4xl font-bold">
              $49<span className="text-lg font-normal text-muted-foreground">/mo</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3">
              {[
                "Real-time DOT Medical Card tracking",
                "Automatic expiration alerts",
                "Driver compliance dashboard",
                "Station Coordinator reporting",
                "Secure document storage",
              ].map((feature, i) => (
                <li key={i} className="flex items-center gap-3 text-sm">
                  <CheckCircleIcon className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span className="text-muted-foreground">{feature}</span>
                </li>
              ))}
            </ul>

            <Separator className="bg-border/30" />

            {checkoutUrl ? (
              <Button
                asChild
                className="w-full bg-gradient-to-r from-orange-500 to-purple-600 hover:from-orange-600 hover:to-purple-700 text-white shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all h-12 text-base"
              >
                <a href={checkoutUrl}>
                  <CreditCardIcon className="w-5 h-5 mr-2" />
                  Activate Compliance Tracking
                </a>
              </Button>
            ) : (
              <Button
                disabled
                className="w-full h-12 text-base"
              >
                Payment link unavailable — contact your Station Coordinator
              </Button>
            )}

            <p className="text-center text-xs text-muted-foreground">
              Cancel anytime. Billed monthly via Stripe.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// --- ACTIVE DASHBOARD ---
function ActiveDashboard({ isp, drivers }: { isp: ISPData; drivers: Driver[] }) {
  const totalDrivers = drivers.length;
  const expiredCount = drivers.filter(
    (d) => getDaysUntilExpiration(d.medical_card_expiration) < 0
  ).length;
  const expiringCount = drivers.filter(
    (d) => {
      const days = getDaysUntilExpiration(d.medical_card_expiration);
      return days >= 0 && days <= 30;
    }
  ).length;
  const compliantCount = drivers.filter((d) => d.is_compliant).length;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/30 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-purple-600 flex items-center justify-center">
              <ShieldCheckIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">{isp.legal_name}</h1>
              <p className="text-xs text-muted-foreground font-mono">DOT# {isp.dot_number}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full mr-2 animate-pulse" />
              Active
            </Badge>
            {isp.driver_fitness_score !== null && (
              <Badge
                className={`font-mono ${
                  isp.driver_fitness_score >= 75
                    ? "bg-red-500/15 text-red-400 border-red-500/30"
                    : isp.driver_fitness_score >= 50
                    ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                    : "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                }`}
              >
                BASIC: {isp.driver_fitness_score}%
              </Badge>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-8 py-8 space-y-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-card/50 border-border/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wider">
                Total Drivers
              </CardDescription>
              <UserIcon className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{totalDrivers}</p>
              <p className="text-xs text-muted-foreground mt-1">Registered</p>
            </CardContent>
          </Card>

          <Card className="bg-card/50 border-border/50 hover:border-emerald-500/30 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wider">
                Compliant
              </CardDescription>
              <CheckCircleIcon className="w-4 h-4 text-emerald-400" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-emerald-400">{compliantCount}</p>
              <p className="text-xs text-muted-foreground mt-1">Cards valid</p>
            </CardContent>
          </Card>

          <Card className="bg-card/50 border-border/50 hover:border-amber-500/30 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wider">
                Expiring Soon
              </CardDescription>
              <CalendarIcon className="w-4 h-4 text-amber-400" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-amber-400">{expiringCount}</p>
              <p className="text-xs text-muted-foreground mt-1">Within 30 days</p>
            </CardContent>
          </Card>

          <Card className="bg-card/50 border-border/50 hover:border-red-500/30 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wider">
                Expired
              </CardDescription>
              <AlertTriangleIcon className="w-4 h-4 text-red-400" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-red-400">{expiredCount}</p>
              <p className="text-xs text-muted-foreground mt-1">Immediate action needed</p>
            </CardContent>
          </Card>
        </div>

        <Separator className="bg-border/30" />

        {/* Drivers Table */}
        <Card className="bg-card/30 border-border/50">
          <CardHeader>
            <CardTitle className="text-base">Driver Compliance Matrix</CardTitle>
            <CardDescription>
              DOT Medical Card expiration tracking for all registered drivers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {drivers.length === 0 ? (
              <div className="text-center py-16 space-y-4">
                <UserIcon className="w-10 h-10 text-muted-foreground mx-auto" />
                <div>
                  <p className="text-sm font-medium">No drivers registered yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Add your drivers to begin tracking their DOT Medical Card compliance.
                  </p>
                </div>
                <Button className="bg-gradient-to-r from-orange-500 to-purple-600 hover:from-orange-600 hover:to-purple-700 text-white">
                  <UserIcon className="w-4 h-4 mr-2" />
                  Add First Driver
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-border/30 hover:bg-transparent">
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Driver Name</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">CDL #</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Med Card Expiration</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-center">Time Left</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-center">Status</TableHead>
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-center">Document</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {drivers.map((driver) => {
                    const days = getDaysUntilExpiration(driver.medical_card_expiration);
                    return (
                      <TableRow
                        key={driver.id}
                        className="border-border/20 hover:bg-accent/30 transition-colors"
                      >
                        <TableCell className="font-medium text-sm">{driver.name}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {driver.cdl_number || "—"}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {new Date(driver.medical_card_expiration).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </TableCell>
                        <TableCell className="text-center">
                          {getExpirationBadge(driver.medical_card_expiration)}
                        </TableCell>
                        <TableCell className="text-center">
                          {driver.is_compliant ? (
                            <CheckCircleIcon className="w-4 h-4 text-emerald-400 mx-auto" />
                          ) : (
                            <AlertTriangleIcon className="w-4 h-4 text-red-400 mx-auto" />
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {driver.med_card_file_path ? (
                            <Badge variant="outline" className="text-xs cursor-pointer hover:bg-accent/50">
                              View PDF
                            </Badge>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-xs h-7 border-dashed border-orange-500/30 text-orange-400 hover:bg-orange-500/10"
                            >
                              Upload
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

// --- MAIN PAGE ---
export default function ISPDashboardPage() {
  const params = useParams();
  const ispId = params.id as string;

  const [state, setState] = useState<"loading" | "paywall" | "active" | "error">("loading");
  const [ispData, setIspData] = useState<ISPData | null>(null);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/isps/${ispId}/dashboard`, {
        headers: { Authorization: `Bearer ${ispId}` },
        cache: "no-store",
      });

      const json = await res.json();

      if (res.status === 402) {
        // Paywall
        const paywallData = json as PaywallResponse;
        setIspData(paywallData.data);
        setCheckoutUrl(paywallData.checkout_url);
        setState("paywall");
      } else if (res.ok) {
        // Active
        const dashData = json as DashboardResponse;
        setIspData(dashData.isp);
        setDrivers(dashData.drivers);
        setState("active");
      } else {
        setErrorMsg(json.detail || "Unknown error");
        setState("error");
      }
    } catch (e: any) {
      setErrorMsg(e.message);
      setState("error");
    }
  }, [ispId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (state === "loading") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="bg-card/50 border-red-500/20 max-w-md">
          <CardContent className="pt-6 text-center space-y-3">
            <AlertTriangleIcon className="w-8 h-8 text-red-400 mx-auto" />
            <p className="text-sm text-red-400">{errorMsg}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (state === "paywall" && ispData) {
    return <PaywallScreen data={ispData} checkoutUrl={checkoutUrl} />;
  }

  if (state === "active" && ispData) {
    return <ActiveDashboard isp={ispData} drivers={drivers} />;
  }

  return null;
}
