"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Driver } from "@/lib/types";
import { cn } from "@/lib/utils";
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
function LockIcon({ className, "aria-label": ariaLabel }: { className?: string; "aria-label"?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
      aria-label={ariaLabel}
      role={ariaLabel ? "img" : "presentation"}
    >
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function ShieldCheckIcon({ className, "aria-label": ariaLabel }: { className?: string; "aria-label"?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
      aria-label={ariaLabel}
      role={ariaLabel ? "img" : "presentation"}
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function UserIcon({ className, "aria-label": ariaLabel }: { className?: string; "aria-label"?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
      aria-label={ariaLabel}
      role={ariaLabel ? "img" : "presentation"}
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function CalendarIcon({ className, "aria-label": ariaLabel }: { className?: string; "aria-label"?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
      aria-label={ariaLabel}
      role={ariaLabel ? "img" : "presentation"}
    >
      <path d="M8 2v4" /><path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
    </svg>
  );
}

function AlertTriangleIcon({ className, "aria-label": ariaLabel }: { className?: string; "aria-label"?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
      aria-label={ariaLabel}
      role={ariaLabel ? "img" : "presentation"}
    >
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" /><path d="M12 17h.01" />
    </svg>
  );
}

function CheckCircleIcon({ className, "aria-label": ariaLabel }: { className?: string; "aria-label"?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
      aria-label={ariaLabel}
      role={ariaLabel ? "img" : "presentation"}
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  );
}

function SettingsIcon({ className, "aria-label": ariaLabel }: { className?: string; "aria-label"?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className} 
      aria-label={ariaLabel} 
      role={ariaLabel ? "img" : "presentation"}
    >
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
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
              <a 
                href={checkoutUrl}
                className={cn(
                  "w-full bg-gradient-to-r from-orange-500 to-purple-600 hover:from-orange-600 hover:to-purple-700 text-white shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 transition-all h-12 text-base flex items-center justify-center rounded-lg font-medium"
                )}
              >
                <CreditCardIcon className="w-5 h-5 mr-2" />
                Activate Compliance Tracking
              </a>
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
}// --- ACTIVE DASHBOARD ---
function ActiveDashboard({ 
  isp, 
  drivers: initialDrivers, 
  id,
  onRefresh 
}: { 
  isp: ISPData; 
  drivers: Driver[]; 
  id: string;
  onRefresh: () => Promise<void>;
}) {
  const [drivers, setDrivers] = useState(initialDrivers);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newDriver, setNewDriver] = useState({
    name: "",
    cdl_number: "",
    medical_card_expiration: ""
  });

  useEffect(() => {
    setDrivers(initialDrivers);
  }, [initialDrivers]);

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

  const handleAddDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      // In dev mode, we use the ISP ID as the auth token
      const res = await fetch(`${API_BASE}/api/isps/${id}/drivers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${id}`,
        },
        body: JSON.stringify(newDriver),
      });
      if (!res.ok) throw new Error("Failed to add driver");
      
      await onRefresh();
      setIsModalOpen(false);
      setNewDriver({ name: "", cdl_number: "", medical_card_expiration: "" });
    } catch (e: any) {
      alert(e.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteDriver = async (driverId: string) => {
    if (!confirm("Are you sure? This will remove the driver from compliance tracking.")) return;
    try {
      const res = await fetch(`${API_BASE}/api/drivers/${driverId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${id}` },
      });
      if (!res.ok) throw new Error("Failed to delete");
      await onRefresh();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleBillingPortal = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/billing-portal?ref_id=${id}`, {
        headers: { Authorization: `Bearer ${id}` },
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Failed to open billing portal");
      }
      const { url } = await res.json();
      window.location.href = url;
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/30 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-purple-600 flex items-center justify-center hover:opacity-90 transition-opacity">
              <ShieldCheckIcon className="w-5 h-5 text-white" />
            </Link>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">{isp.legal_name}</h1>
              <p className="text-xs text-muted-foreground font-mono">DOT# {isp.dot_number}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button 
              size="sm" 
              variant="outline"
              className="border-dashed border-border/50 text-xs h-8"
              onClick={() => setIsModalOpen(true)}
            >
              <UserIcon className="w-3.5 h-3.5 mr-2" />
              Add Driver
            </Button>
            <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/40 px-3 py-1 text-xs font-bold shadow-lg shadow-emerald-500/10">
              <span className="w-2 h-2 bg-emerald-400 rounded-full mr-2 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              ACTIVE COMPLIANCE
            </Badge>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-all rounded-lg"
              onClick={handleBillingPortal}
              title="Manage Billing"
            >
              <SettingsIcon className="w-4 h-4" />
            </Button>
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
              <UserIcon className="w-4 h-4 text-muted-foreground" aria-label="Total registered drivers" />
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
              <CheckCircleIcon className="w-4 h-4 text-emerald-400" aria-label="Compliant drivers count" />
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
              <CalendarIcon className="w-4 h-4 text-amber-400" aria-label="Drivers expiring soon" />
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
              <AlertTriangleIcon className="w-4 h-4 text-red-400" aria-label="Expired drivers found" />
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
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Driver Compliance Matrix</CardTitle>
              <CardDescription>
                DOT Medical Card expiration tracking for all registered drivers.
              </CardDescription>
            </div>
            <Button 
              size="sm" 
              className="bg-orange-500 text-white hover:bg-orange-600 transition-colors"
              onClick={() => setIsModalOpen(true)}
            >
              <UserIcon className="w-4 h-4 mr-2" />
              Add Driver
            </Button>
          </CardHeader>
          <CardContent>
            {drivers.length === 0 ? (
              <div className="text-center py-20 px-6 border-2 border-dashed border-border/20 rounded-xl bg-card/10 space-y-6">
                <div className="w-16 h-16 bg-muted/20 rounded-full flex items-center justify-center mx-auto">
                  <UserIcon className="w-8 h-8 text-muted-foreground/50" />
                </div>
                <div className="space-y-1">
                  <p className="text-lg font-semibold tracking-tight">Your Compliance Matrix is Ready</p>
                  <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                    Start by registering your first driver to track their DOT Medical Card expirations in real-time.
                  </p>
                </div>
                <Button 
                  className="bg-gradient-to-r from-orange-500 to-purple-600 hover:from-orange-600 hover:to-purple-700 text-white shadow-lg shadow-orange-500/20 px-8 h-11"
                  onClick={() => setIsModalOpen(true)}
                >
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
                    <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-right">Actions</TableHead>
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
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                            onClick={() => handleDeleteDriver(driver.id)}
                          >
                            <AlertTriangleIcon className="w-4 h-4" aria-label="Delete driver" />
                          </Button>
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

      {/* Add Driver Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-card border border-border/50 rounded-2xl shadow-2xl p-6 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold tracking-tight">Register Driver</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>

            <form onSubmit={handleAddDriver} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Full Name</label>
                <input 
                  autoFocus
                  required
                  className="w-full bg-accent/30 border border-border/50 rounded-lg h-11 px-4 text-sm focus:outline-none focus:ring-1 focus:ring-orange-500/50"
                  placeholder="e.g. Marcus Wright"
                  value={newDriver.name}
                  onChange={e => setNewDriver({...newDriver, name: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">CDL Number</label>
                <input 
                  className="w-full bg-accent/30 border border-border/50 rounded-lg h-11 px-4 text-sm focus:outline-none focus:ring-1 focus:ring-orange-500/50"
                  placeholder="Optional"
                  value={newDriver.cdl_number}
                  onChange={e => setNewDriver({...newDriver, cdl_number: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Med Card Expiration</label>
                <input 
                  type="date"
                  required
                  className="w-full bg-accent/30 border border-border/50 rounded-lg h-11 px-4 text-sm focus:outline-none focus:ring-1 focus:ring-orange-500/50"
                  value={newDriver.medical_card_expiration}
                  onChange={e => setNewDriver({...newDriver, medical_card_expiration: e.target.value})}
                />
              </div>
              <div className="pt-4 flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                <Button 
                  type="submit" 
                  className="flex-1 bg-gradient-to-r from-orange-500 to-purple-600 text-white"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Saving..." : "Register Driver"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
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
    return <ActiveDashboard isp={ispData} drivers={drivers} id={ispId} onRefresh={loadDashboard} />;
  }

  return null;
}
