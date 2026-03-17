"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ISP } from "@/lib/types";
import { fetchStationISPs, startHunt, fetchHuntStatus, mandateISP } from "@/lib/api";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// --- CONFIG (MVP: hardcoded station) ---
const STATION_ID = "c18bb254-317f-48c9-819e-a49eded3c9fa";
const STATION_NAME = "Chicago Ground Hub";
const STATION_ZIP = "60601";
const AUTH_TOKEN = STATION_ID; // Dev mode: UUID as token

// --- ICONS ---
function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
    </svg>
  );
}

function TruckIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18h2a1 1 0 0 0 1-1v-3.28a1 1 0 0 0-.684-.948l-1.923-.641a1 1 0 0 1-.684-.948V8h2a1 1 0 0 1 1 1h2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17" cy="18" r="2" />
    </svg>
  );
}

function AlertTriangleIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l2.27-2.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function SettingsIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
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

function CrosshairIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10" />
      <line x1="22" x2="18" y1="12" y2="12" />
      <line x1="6" x2="2" y1="12" y2="12" />
      <line x1="12" x2="12" y1="2" y2="6" />
      <line x1="12" x2="12" y1="18" y2="22" />
    </svg>
  );
}

function ActivityIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />
    </svg>
  );
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function FileDownIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="3" y2="15" />
    </svg>
  );
}

function BuildingIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01" /><path d="M16 6h.01" />
      <path d="M8 10h.01" /><path d="M16 10h.01" />
      <path d="M8 14h.01" /><path d="M16 14h.01" />
    </svg>
  );
}

// --- HELPERS ---
function getStatusBadge(status: string) {
  switch (status) {
    case "active":
      return <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25">Active</Badge>;
    case "inactive":
      return <Badge className="bg-red-500/15 text-red-400 border-red-500/30 hover:bg-red-500/25">Inactive</Badge>;
    case "past_due":
      return <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 hover:bg-amber-500/25">Past Due</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

function getTrustScoreBadge(score: number | null, locked: boolean = false) {
  if (locked) {
    return (
      <div className="flex items-center justify-center gap-1">
        <span className="text-muted-foreground/30 blur-[2px] font-mono text-xs">88</span>
        <LockIcon className="w-3 h-3 text-red-500/50 animate-pulse" />
      </div>
    );
  }
  if (score === null || score === undefined)
    return <span className="text-muted-foreground text-xs">N/A</span>;
  
  let colorClass = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  if (score < 40) colorClass = "bg-red-500/15 text-red-400 border-red-500/30 shadow-[0_0_10px_rgba(239,68,68,0.2)]";
  else if (score < 70) colorClass = "bg-orange-500/15 text-orange-400 border-orange-500/30";
  else if (score < 90) colorClass = "bg-yellow-500/15 text-yellow-500 border-yellow-500/30";

  return (
    <Badge className={`${colorClass} font-mono px-2 py-0.5`}>
      {score}
    </Badge>
  );
}

function getMedicalFitnessBadge(score: number) {
  let colorClass = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  let icon = <CheckCircleIcon className="w-3 h-3" />;
  
  if (score < 100) {
    colorClass = "bg-amber-500/15 text-amber-500 border-amber-500/30 animate-pulse";
    icon = <AlertTriangleIcon className="w-3 h-3 text-amber-500" />;
  }

  return (
    <Badge className={`${colorClass} flex items-center justify-center gap-1.5 font-mono px-2 py-0.5 mx-auto w-16`}>
      {icon}
      {score}%
    </Badge>
  );
}

function getRiskLevelBadge(level: string, locked: boolean = false) {
  if (locked) return <Badge variant="outline" className="border-border/50 text-muted-foreground/50 opacity-50">LOCKED</Badge>;
  
  let styles = "bg-muted text-muted-foreground";
  switch (level) {
    case "CRITICAL": styles = "bg-red-500/20 text-red-400 border-red-500/40 animate-pulse"; break;
    case "HIGH": styles = "bg-orange-500/20 text-orange-400 border-orange-500/40"; break;
    case "MODERATE": styles = "bg-yellow-500/20 text-yellow-400 border-yellow-500/40"; break;
    case "LOW": styles = "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"; break;
  }

  return <Badge className={`${styles} font-bold text-[10px] tracking-tighter`}>{level}</Badge>;
}

// --- MAIN PAGE ---
export default function DashboardPage() {
  const [isps, setIsps] = useState<ISP[]>([]);
  const [loading, setLoading] = useState(true);
  const [huntStatus, setHuntStatus] = useState<string>("idle");
  const [error, setError] = useState<string | null>(null);
  const [mandatingId, setMandatingId] = useState<string | null>(null);
  const [billing, setBilling] = useState<StationBilling | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);

  const loadISPs = useCallback(async () => {
    try {
      const data = await fetchStationISPs(STATION_ID, AUTH_TOKEN);
      setIsps(data.isps);
      setBilling(data.station_billing);
      if (data.station_billing.is_locked) {
        setShowPaywall(true);
      }
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadISPs();
  }, [loadISPs]);

  const handleHunt = async () => {
    setHuntStatus("running");
    try {
      await startHunt(STATION_ID, STATION_ZIP, AUTH_TOKEN);
      // Poll for completion
      const interval = setInterval(async () => {
        const status = await fetchHuntStatus(STATION_ID, AUTH_TOKEN);
        setHuntStatus(status.hunt_status);
        if (status.hunt_status === "done" || status.hunt_status === "failed") {
          clearInterval(interval);
          await loadISPs(); // Refresh data
        }
      }, 3000);
    } catch (e: any) {
      setHuntStatus("failed");
      setError(e.message);
    }
  };
  const handleMandate = async (ispId: string) => {
    setMandatingId(ispId);
    try {
      await mandateISP(ispId, AUTH_TOKEN);
      setTimeout(() => setMandatingId(null), 2000);
    } catch (e: any) {
      alert(e.message);
      setMandatingId(null);
    }
  };

  const handleBillingPortal = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/billing-portal?ref_id=${STATION_ID}`, {
        headers: { Authorization: `Bearer ${AUTH_TOKEN}` },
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

  const handleDownloadAudit = async (ispId: string, legalName: string) => {
    try {
      const resp = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/isps/${ispId}/audit-report`, {
        headers: {
          'Authorization': `Bearer ${AUTH_TOKEN}`
        }
      });
      if (!resp.ok) throw new Error('Failed to generate report');
      
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AUDIT_${legalName.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Download error:', error);
    }
  };

  // Computed stats
  const totalISPs = isps.length;
  const activeCount = isps.filter((i) => i.subscription_status === "active").length;
  const highRiskCount = isps.filter((i) => (i.driver_fitness_score || 0) < 75).length;
  const voAlertCount = isps.filter((i) => i.has_forensic_anomaly).length;

  return (
    <div className="min-h-screen bg-background flex">
      {/* --- SIDEBAR --- */}
      <aside className="w-64 border-r border-border/50 bg-card/30 backdrop-blur-sm flex flex-col">
        <div className="p-6 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-orange-500 to-purple-600 flex items-center justify-center">
              <ShieldIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight">ISP Tracker</h1>
              <p className="text-xs text-muted-foreground">FedEx Ground</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          <Link href="/" className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-accent/50 text-foreground text-sm font-medium transition-colors">
            <ActivityIcon className="w-4 h-4 text-orange-400" />
            Dashboard
          </Link>
          <Link href="/stations" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/30 text-sm transition-colors">
            <BuildingIcon className="w-4 h-4" />
            Stations
          </Link>
          <Link href="/isps" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/30 text-sm transition-colors">
            <TruckIcon className="w-4 h-4" />
            ISPs
          </Link>
        </nav>

        <div className="p-4 border-t border-border/50">
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-purple-600 flex items-center justify-center text-xs font-bold text-white">
              SC
            </div>
            <div>
              <p className="text-xs font-medium">Station Coordinator</p>
              <p className="text-xs text-muted-foreground">{STATION_ZIP}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* --- MAIN CONTENT --- */}
      <main className="flex-1 overflow-auto">
        {/* Top Bar */}
        <header className="sticky top-0 z-10 border-b border-border/50 bg-background/80 backdrop-blur-md">
          <div className="flex items-center justify-between px-8 py-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">{STATION_NAME}</h2>
              <p className="text-sm text-muted-foreground">
                FedEx Ground Hub · ZIP {STATION_ZIP}
              </p>
            </div>
            <div className="flex items-center gap-6">
              {billing && (
                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Forensic Usage</span>
                    <span className={`text-[10px] font-mono font-bold ${billing.usage >= billing.limit ? 'text-red-400' : 'text-orange-400'}`}>
                      {billing.usage} / {billing.limit}
                    </span>
                  </div>
                  <div className="w-32 h-1 bg-muted rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 ${billing.usage >= billing.limit ? 'bg-red-500' : 'bg-orange-500'}`} 
                      style={{ width: `${Math.min(100, (billing.usage / billing.limit) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
              {billing?.subscription_status === 'active' && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-8 w-8 text-muted-foreground hover:text-foreground transition-colors hover:bg-accent/50"
                      onClick={handleBillingPortal}
                    >
                      <SettingsIcon className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Manage Station Billing</TooltipContent>
                </Tooltip>
              )}
              <Button
                onClick={handleHunt}
                disabled={huntStatus === "running" || (billing?.is_locked && billing?.subscription_status !== 'active')}
                className="bg-gradient-to-r from-orange-500 to-purple-600 hover:from-orange-600 hover:to-purple-700 text-white shadow-lg shadow-orange-500/20 transition-all hover:shadow-orange-500/40 disabled:opacity-50"
              >
                <CrosshairIcon className="w-4 h-4 mr-2" />
                {huntStatus === "running" ? "Hunting..." : "Hunt ISPs"}
              </Button>
            </div>
          </div>
        </header>

        <div className="p-8 space-y-8">
          {/* Hunt Status Banner */}
          {huntStatus === "running" && (
            <div className="rounded-lg border border-orange-500/30 bg-orange-500/5 p-4 flex items-center gap-3 animate-pulse">
              <CrosshairIcon className="w-5 h-5 text-orange-400" />
              <p className="text-sm text-orange-300">
                Scraping FMCSA SAFER and SMS databases for ISPs near ZIP {STATION_ZIP}...
              </p>
            </div>
          )}
          {huntStatus === "failed" && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-4 flex items-center gap-3">
              <AlertTriangleIcon className="w-5 h-5 text-red-400" />
              <p className="text-sm text-red-300">
                Hunt failed. Check server logs for details.
              </p>
            </div>
          )}

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-card/50 border-border/50 backdrop-blur-sm hover:border-border transition-colors">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  Total ISPs
                </CardDescription>
                <TruckIcon className="w-4 h-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold tracking-tight">{totalISPs}</p>
                <p className="text-xs text-muted-foreground mt-1">Tracked in geofence</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border/50 backdrop-blur-sm hover:border-emerald-500/30 transition-colors">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  Active Subscriptions
                </CardDescription>
                <CheckCircleIcon className="w-4 h-4 text-emerald-400" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold tracking-tight text-emerald-400">
                  {activeCount}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Compliant & paying</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border/50 backdrop-blur-sm hover:border-red-500/30 transition-colors">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  High Risk ISPs
                </CardDescription>
                <AlertTriangleIcon className="w-4 h-4 text-red-400" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold tracking-tight text-red-400">
                  {highRiskCount}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Driver Fitness &lt; 75%</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border/50 backdrop-blur-sm hover:border-amber-500/30 transition-colors">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  Forensic Threats
                </CardDescription>
                <BuildingIcon className="w-4 h-4 text-amber-400" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold tracking-tight text-amber-400">
                  {voAlertCount}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Critical liability detected</p>
              </CardContent>
            </Card>
          </div>

          <Separator className="bg-border/30" />

          {/* ISP Table */}
          <Card className="bg-card/30 border-border/50">
            <CardHeader>
              <CardTitle className="text-base">ISP Compliance Matrix</CardTitle>
              <CardDescription>
                Real-time FMCSA SAFER and SMS data for ISPs in your service area.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : error ? (
                <div className="text-center py-12">
                  <AlertTriangleIcon className="w-8 h-8 text-red-400 mx-auto mb-3" />
                  <p className="text-sm text-red-400">{error}</p>
                </div>
              ) : isps.length === 0 ? (
                <div className="text-center py-12">
                  <CrosshairIcon className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">
                    No ISPs found. Click &quot;Hunt ISPs&quot; to scan your area.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/30 hover:bg-transparent">
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">ISP Name</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">DOT #</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Status</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-center">Trucks</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-center">Driver Fitness</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-center">Trust Score</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-center">Forensic Verdict</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Address</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-right font-bold text-orange-400">Mandate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isps.map((isp) => (
                      <TableRow
                        key={isp.id}
                        className="border-border/20 hover:bg-accent/30 cursor-pointer transition-colors group"
                      >
                        <TableCell className="font-medium text-sm">
                          {isp.legal_name}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {isp.dot_number}
                        </TableCell>
                        <TableCell>{getStatusBadge(isp.subscription_status)}</TableCell>
                        <TableCell className="text-center font-mono text-sm">
                          {isp.power_units}
                        </TableCell>
                        <TableCell className="text-center">
                          {getMedicalFitnessBadge(isp.driver_fitness_score || 0)}
                        </TableCell>
                        <TableCell className="text-center">
                          {getTrustScoreBadge(isp.trust_score, isp.forensic_audit_locked)}
                        </TableCell>
                        <TableCell className="text-center">
                          <Tooltip>
                            <TooltipTrigger>
                              {getRiskLevelBadge(isp.risk_level, isp.forensic_audit_locked)}
                            </TooltipTrigger>
                            <TooltipContent side="left" className="max-w-xs bg-slate-900 border-slate-800 text-xs">
                              {isp.forensic_audit_locked 
                                ? (
                                  <div className="space-y-1">
                                    <p className="font-bold text-red-400 flex items-center gap-1">
                                      <LockIcon className="w-3 h-3" /> PAYWALL_LOCKED
                                    </p>
                                    <p className="text-muted-foreground">The forensic summary and defect flags are masked for inactive ISPs.</p>
                                    <p className="text-orange-400 italic">Mandate payment to reveal killer payload.</p>
                                  </div>
                                ) 
                                : (
                                  <div className="space-y-2">
                                    <p className="font-bold text-orange-400">FORENSIC VERDICT:</p>
                                    <p className="text-slate-200">{isp.forensic_summary}</p>
                                    {isp.forensic_flags && isp.forensic_flags.length > 0 && (
                                      <div className="pt-2 border-t border-slate-800">
                                        <p className="text-[10px] text-muted-foreground uppercase mb-1">Defects Found:</p>
                                        <div className="flex flex-wrap gap-1">
                                          {isp.forensic_flags.map(f => (
                                            <span key={f} className="bg-red-500/20 text-red-300 text-[10px] px-1.5 py-0.5 rounded border border-red-500/30">
                                              {f.replace("FORENSIC_", "").replace("RISK_", "")}
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                          {isp.physical_address}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {isp.phone && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      window.location.href = `tel:${isp.phone}`;
                                    }}
                                  >
                                    <PhoneIcon className="w-4 h-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Call ISP: {isp.phone}</TooltipContent>
                              </Tooltip>
                            )}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDownloadAudit(isp.id, isp.legal_name);
                                  }}
                                >
                                  <FileDownIcon className="w-4 h-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Download Forensic Dossier</TooltipContent>
                            </Tooltip>
                            
                            <Button
                              size="sm"
                              variant="outline"
                              className={`transition-all ${
                                mandatingId === isp.id 
                                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400" 
                                  : "bg-orange-500/10 border-orange-500/30 text-orange-400 hover:bg-orange-500 hover:text-white"
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMandate(isp.id);
                              }}
                              disabled={mandatingId === isp.id}
                            >
                              {mandatingId === isp.id ? "Sent!" : "Mandate"}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* --- FORENSIC HUB PAYWALL --- */}
      {showPaywall && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95 backdrop-blur-md p-4 animate-in fade-in duration-500">
          <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold uppercase tracking-widest">
                <LockIcon className="w-3 h-3" />
                Network Intelligence Locked
              </div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
                Forensic Limit <span className="text-orange-500">Exceeded</span>
              </h1>
              <p className="text-lg text-muted-foreground leading-relaxed">
                Your station has consumed all <span className="text-foreground font-bold font-mono">10 free forensic checks</span>. 
                Forensic deep-dives, address intelligence, and liability shell detection are now paused for this hub.
              </p>
              
              <div className="space-y-4 pt-4">
                <div className="flex gap-4 items-start">
                  <div className="w-10 h-10 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center shrink-0">
                    <ShieldIcon className="w-5 h-5 text-orange-400" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground">Unmask Shadow Carriers</h4>
                    <p className="text-sm text-muted-foreground">Force visible transparency across all ISPs in your geofence.</p>
                  </div>
                </div>
                <div className="flex gap-4 items-start">
                  <div className="w-10 h-10 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
                    <BuildingIcon className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground">Real-time Scam Detection</h4>
                    <p className="text-sm text-muted-foreground">AI-driven spotting of virtual offices and brokerage leeches.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {/* Pro Tier */}
              <Card className="bg-card/50 border-orange-500/30 hover:border-orange-500/50 transition-all shadow-xl shadow-orange-500/5 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-3">
                  <Badge className="bg-orange-500 text-white text-[10px] font-bold">MOST POPULAR</Badge>
                </div>
                <CardHeader>
                  <CardTitle className="text-xl">Forensic Hub PRO</CardTitle>
                  <CardDescription>1,000 Forensic Checks / mo</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold">$499</span>
                    <span className="text-muted-foreground text-sm">/month</span>
                  </div>
                  <Button 
                    asChild
                    className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold h-12"
                  >
                    <a href={`http://localhost:8000/api/stations/${STATION_ID}/checkout-forensics?tier=pro`}>
                      Upgrade Hub Access
                    </a>
                  </Button>
                </CardContent>
              </Card>

              {/* Enterprise Tier */}
              <Card className="bg-card/30 border-purple-500/20 hover:border-purple-500/40 transition-all">
                <CardHeader>
                  <CardTitle className="text-xl">Enterprise Intel</CardTitle>
                  <CardDescription>10,000 Forensic Checks / mo</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold">$2,499</span>
                    <span className="text-muted-foreground text-sm">/month</span>
                  </div>
                  <Button 
                    asChild
                    variant="outline"
                    className="w-full border-purple-500/50 hover:bg-purple-500/10 text-purple-400 font-bold h-12"
                  >
                    <a href={`http://localhost:8000/api/stations/${STATION_ID}/checkout-forensics?tier=enterprise`}>
                      Go Enterprise
                    </a>
                  </Button>
                </CardContent>
              </Card>

              <button 
                onClick={() => setShowPaywall(false)}
                className="text-xs text-muted-foreground hover:text-foreground underline transition-colors pt-2"
              >
                Continue with limited dashboard (LOCKED)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
