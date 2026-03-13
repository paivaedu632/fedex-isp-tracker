"use client";

import { useState, useEffect, useCallback } from "react";
import { ISP } from "@/lib/types";
import { fetchStationISPs, startHunt, fetchHuntStatus } from "@/lib/api";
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

function getDriverFitnessBadge(score: number | null) {
  if (score === null || score === undefined)
    return <span className="text-muted-foreground text-xs">N/A</span>;
  if (score >= 75)
    return (
      <Badge className="bg-red-500/15 text-red-400 border-red-500/30 font-mono">
        {score}%
      </Badge>
    );
  if (score >= 50)
    return (
      <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 font-mono">
        {score}%
      </Badge>
    );
  return (
    <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 font-mono">
      {score}%
    </Badge>
  );
}

// --- MAIN PAGE ---
export default function DashboardPage() {
  const [isps, setIsps] = useState<ISP[]>([]);
  const [loading, setLoading] = useState(true);
  const [huntStatus, setHuntStatus] = useState<string>("idle");
  const [error, setError] = useState<string | null>(null);

  const loadISPs = useCallback(async () => {
    try {
      const data = await fetchStationISPs(STATION_ID, AUTH_TOKEN);
      setIsps(data);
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

  // Computed stats
  const totalISPs = isps.length;
  const activeCount = isps.filter((i) => i.subscription_status === "active").length;
  const highRiskCount = isps.filter((i) => i.driver_fitness_score !== null && i.driver_fitness_score >= 75).length;
  const voAlertCount = isps.filter((i) => i.has_virtual_office_risk).length;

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
          <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-accent/50 text-foreground text-sm font-medium transition-colors">
            <ActivityIcon className="w-4 h-4 text-orange-400" />
            Dashboard
          </a>
          <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/30 text-sm transition-colors">
            <BuildingIcon className="w-4 h-4" />
            Stations
          </a>
          <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/30 text-sm transition-colors">
            <TruckIcon className="w-4 h-4" />
            ISPs
          </a>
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
            <Button
              onClick={handleHunt}
              disabled={huntStatus === "running"}
              className="bg-gradient-to-r from-orange-500 to-purple-600 hover:from-orange-600 hover:to-purple-700 text-white shadow-lg shadow-orange-500/20 transition-all hover:shadow-orange-500/40 disabled:opacity-50"
            >
              <CrosshairIcon className="w-4 h-4 mr-2" />
              {huntStatus === "running" ? "Hunting..." : "Hunt ISPs"}
            </Button>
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
                <p className="text-xs text-muted-foreground mt-1">Driver Fitness ≥ 75%</p>
              </CardContent>
            </Card>

            <Card className="bg-card/50 border-border/50 backdrop-blur-sm hover:border-amber-500/30 transition-colors">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wider">
                  Virtual Office Alerts
                </CardDescription>
                <BuildingIcon className="w-4 h-4 text-amber-400" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold tracking-tight text-amber-400">
                  {voAlertCount}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Forensic anomalies</p>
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
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground text-center">V.O. Risk</TableHead>
                      <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Address</TableHead>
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
                          {getDriverFitnessBadge(isp.driver_fitness_score)}
                        </TableCell>
                        <TableCell className="text-center">
                          <Tooltip>
                            <TooltipTrigger>
                              {isp.has_virtual_office_risk ? (
                                <AlertTriangleIcon className="w-4 h-4 text-amber-400 mx-auto" />
                              ) : (
                                <CheckCircleIcon className="w-4 h-4 text-emerald-500/50 mx-auto" />
                              )}
                            </TooltipTrigger>
                            <TooltipContent>
                              {isp.has_virtual_office_risk
                                ? "Virtual office or suspicious address detected"
                                : "Physical address verified"}
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                          {isp.physical_address}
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
    </div>
  );
}
