import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BuildingIcon, MapPinIcon, TruckIcon } from "lucide-react";
import Link from "next/link";

const STATIONS = [
  { id: "c18bb254-317f-48c9-819e-a49eded3c9fa", name: "Chicago Ground Hub", zip: "60601", isps: 12, status: "active" },
  { id: "other-hub", name: "Miami Terminal Scan", zip: "33101", isps: 0, status: "discovery" },
];

export default function StationsPage() {
  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Active Hubs</h1>
          <p className="text-muted-foreground">Select a station to view forensic intelligence.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {STATIONS.map((hub) => (
            <Link key={hub.id} href="/">
              <Card className="bg-card/50 border-border/50 hover:border-orange-500/30 transition-all cursor-pointer group">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <CardTitle className="group-hover:text-orange-400 transition-colors">{hub.name}</CardTitle>
                    <Badge variant={hub.status === 'active' ? 'default' : 'secondary'}>{hub.status}</Badge>
                  </div>
                  <CardDescription className="flex items-center gap-1">
                    <MapPinIcon className="w-3 h-3" />
                    ZIP {hub.zip}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <TruckIcon className="w-4 h-4" />
                      {hub.isps} ISPs
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
