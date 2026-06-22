"use client";

import type { SetupRow } from "@/lib/core";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Breakdown } from "./Breakdown";
import { FlagOutput } from "./FlagOutput";

type Props = {
  rows: SetupRow[];
  command: string;
};

export function OutputTabs({ rows, command }: Props) {
  return (
    <Tabs defaultValue="breakdown" className="mt-4">
      <TabsList>
        <TabsTrigger value="breakdown">Breakdown</TabsTrigger>
        <TabsTrigger value="commands">Commands</TabsTrigger>
      </TabsList>
      <TabsContent value="breakdown">
        <Breakdown rows={rows} />
      </TabsContent>
      <TabsContent value="commands">
        <FlagOutput command={command} />
      </TabsContent>
    </Tabs>
  );
}
