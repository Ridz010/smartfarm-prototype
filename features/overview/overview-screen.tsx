"use client";

import { PanelSkeleton } from "@/components/common/panel";
import { LiveGate } from "../live/live-gate";
import { PageHeader } from "../shell/page-header";
import { BedMap } from "./bed-map";
import { ConditionsList } from "./conditions-list";
import { FlowCard } from "./flow-card";
import { KpiCard } from "./kpi-card";
import { PumpTile, SoilTile, TankTile } from "./quick-tiles";
import { StatusHero } from "./status-hero";

/**
 * Reading order, top to bottom, is the order of questions a kader asks:
 * 1. Is everything fine? (one status sentence)  2. Water, pump, soil (three answers)
 * 3. Which bed, and the other readings  4. Today's water and the program target.
 */
export function OverviewScreen() {
  return (
    <>
      <PageHeader title="Beranda" />
      <LiveGate
        skeleton={
          <div className="flex flex-col gap-4">
            <PanelSkeleton lines={2} />
            <div className="grid gap-4 sm:grid-cols-3">
              <PanelSkeleton lines={3} />
              <PanelSkeleton lines={3} />
              <PanelSkeleton lines={3} />
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <StatusHero />
          <div className="grid gap-4 md:grid-cols-3">
            <TankTile />
            <PumpTile />
            <SoilTile />
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-12">
            <div id="peta" className="min-w-0 scroll-mt-4 lg:col-span-8">
              <BedMap />
            </div>
            <div className="min-w-0 lg:col-span-4">
              <ConditionsList />
            </div>
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <FlowCard />
            <KpiCard />
          </div>
        </div>
      </LiveGate>
    </>
  );
}
