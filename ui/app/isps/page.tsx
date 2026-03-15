import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TruckIcon, SearchIcon, AlertTriangleIcon } from "lucide-react";
import Link from "next/link";

export default function ISPsGlobalPage() {
  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Global ISP Registry</h1>
            <p className="text-muted-foreground">Comprehensive list of all carriers tracked across all hubs.</p>
          </div>
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Search DOT # or Legal Name" 
              className="pl-10 pr-4 py-2 bg-muted border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-orange-500 w-64"
            />
          </div>
        </div>

        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Carrier Inventory</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-20 border-2 border-dashed border-border/50 rounded-xl">
              <TruckIcon className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <h3 className="text-lg font-semibold">Consolidating ISP Data...</h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                Navigate to a specific <Link href="/stations" className="text-orange-500 underline">Station</Link> to view detailed carrier compliance matrices.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
