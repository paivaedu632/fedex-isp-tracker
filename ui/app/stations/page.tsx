import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BuildingIcon, MapPinIcon, TruckIcon, ShieldCheckIcon, AlertTriangleIcon, ActivityIcon } from "lucide-react";
import Link from "next/link";

const STATIONS = [
  { 
    id: "c18bb254-317f-48c9-819e-a49eded3c9fa", 
    name: "Irving Ground Hub", 
    zip: "75062", 
    isps: 12, 
    status: "active",
    risk_score: 14,
    alerts: 2
  },
  { 
    id: "nashville-terminal", 
    name: "Nashville Terminal", 
    zip: "37207", 
    isps: 45, 
    status: "active",
    risk_score: 68,
    alerts: 12
  },
  { 
    id: "slc-hub", 
    name: "Salt Lake City Hub", 
    zip: "84104", 
    isps: 28, 
    status: "discovery",
    risk_score: 0,
    alerts: 0
  },
];

export default function StationsPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0b] text-white p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-12">
        <header className="flex justify-between items-end border-b border-white/10 pb-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-orange-500 font-bold tracking-widest uppercase text-xs">
              <ShieldCheckIcon className="w-4 h-4" />
              Forensic Intelligence Network
            </div>
            <h1 className="text-5xl font-extrabold tracking-tighter bg-gradient-to-r from-white to-white/50 bg-clip-text text-transparent">
              Hub Mandate Control
            </h1>
            <p className="text-zinc-500 text-lg max-w-2xl">
              Real-time liability monitoring for FedEx Ground Stations. 
              Mandate ISP compliance to eliminate station-level DOT risk.
            </p>
          </div>
          <div className="flex gap-4">
             <div className="px-6 py-3 rounded-xl bg-white/5 border border-white/10 flex flex-col">
                <span className="text-zinc-500 text-xs uppercase font-bold">Total ISPs</span>
                <span className="text-2xl font-black">85</span>
             </div>
             <div className="px-6 py-3 rounded-xl bg-orange-500/10 border border-orange-500/20 flex flex-col">
                <span className="text-orange-500/70 text-xs uppercase font-bold">Critical Risks</span>
                <span className="text-2xl font-black text-orange-500">14</span>
             </div>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {STATIONS.map((hub) => (
            <Link key={hub.id} href={`/isps?hub=${hub.id}`}>
              <Card className="relative overflow-hidden bg-zinc-900/50 border-white/5 hover:border-orange-500/50 transition-all duration-500 cursor-pointer group hover:translate-y-[-4px]">
                {/* Glassmorphism Background Decoration */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/5 blur-[60px] rounded-full group-hover:bg-orange-500/10 transition-all" />
                
                <CardHeader className="relative z-10">
                  <div className="flex justify-between items-start mb-4">
                    <div className="p-3 rounded-2xl bg-white/5 border border-white/10 group-hover:bg-orange-500/20 group-hover:border-orange-500/30 transition-all">
                      <BuildingIcon className="w-6 h-6 text-zinc-400 group-hover:text-orange-400" />
                    </div>
                    <Badge className={
                      hub.status === 'active' 
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                      : 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'
                    }>
                      {hub.status.toUpperCase()}
                    </Badge>
                  </div>
                  
                  <CardTitle className="text-2xl font-bold group-hover:text-orange-400 transition-colors">
                    {hub.name}
                  </CardTitle>
                  <CardDescription className="flex items-center gap-1.5 text-zinc-500">
                    <MapPinIcon className="w-3.5 h-3.5" />
                    ZIP {hub.zip} • STATION ID: {hub.id.slice(0, 8)}
                  </CardDescription>
                </CardHeader>

                <CardContent className="relative z-10 space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-black/40 border border-white/5 flex flex-col gap-1">
                       <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">ISPs Enrolled</span>
                       <div className="flex items-center gap-2">
                         <TruckIcon className="w-4 h-4 text-zinc-400" />
                         <span className="text-xl font-bold">{hub.isps}</span>
                       </div>
                    </div>
                    <div className="p-4 rounded-xl bg-black/40 border border-white/5 flex flex-col gap-1">
                       <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">Risk Score</span>
                       <div className="flex items-center gap-2">
                         <ActivityIcon className="w-4 h-4 text-orange-500" />
                         <span className={`text-xl font-bold ${hub.risk_score > 50 ? 'text-orange-500' : 'text-zinc-300'}`}>
                           {hub.risk_score}%
                         </span>
                       </div>
                    </div>
                  </div>

                  {hub.alerts > 0 && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold animate-pulse">
                      <AlertTriangleIcon className="w-4 h-4" />
                      {hub.alerts} HIGH-RISK BREACHES DETECTED
                    </div>
                  )}

                  <div className="pt-4 flex justify-end">
                    <span className="text-xs font-bold text-orange-500 opacity-0 group-hover:opacity-100 transition-all flex items-center gap-1">
                      VIEW REVENUE PIPELINE →
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
          
          {/* Add Hub Placeholder */}
          <div className="border-2 border-dashed border-white/5 rounded-xl flex flex-col items-center justify-center p-8 text-zinc-600 hover:border-white/10 hover:text-zinc-400 cursor-pointer transition-all">
             <div className="p-4 rounded-full bg-white/5 mb-4">
               <BuildingIcon className="w-8 h-8" />
             </div>
             <span className="font-bold uppercase tracking-widest text-xs">Provision New Hub</span>
          </div>
        </div>
      </div>
    </div>
  );
}
