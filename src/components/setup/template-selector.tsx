"use client";

import {
  Wifi,
  Network,
  Globe,
  Layers,
  Bookmark,
  Trash2,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { SetupConfig, SetupTemplate } from "@/types/setup";

interface TemplateSelectorProps {
  templates: SetupTemplate[];
  selectedTemplateId: string | null;
  onSelectTemplate: (template: SetupTemplate) => void;
  onStartEmpty: () => void;
  onDeleteCustomTemplate: (id: string, name: string) => void;
}

function CategoryIcon({
  category,
  isBuiltIn,
}: {
  category: SetupTemplate["category"];
  isBuiltIn: boolean;
}) {
  if (!isBuiltIn) return <Bookmark className="h-5 w-5" />;
  switch (category) {
    case "hotspot":
      return <Wifi className="h-5 w-5" />;
    case "hybrid":
      return <Layers className="h-5 w-5" />;
    case "p2p":
      return <Network className="h-5 w-5" />;
    case "bridge":
      return <Globe className="h-5 w-5" />;
    default:
      return <Bookmark className="h-5 w-5" />;
  }
}

function getModuleBadges(config: SetupConfig): string[] {
  const badges: string[] = [];
  if (config.wan.enabled) {
    if (config.wan.mode === "pppoe-client") {
      badges.push("WAN PPPoE");
    } else if (config.wan.mode === "static-p2p") {
      badges.push("WAN Static /30");
    } else {
      badges.push("WAN DHCP");
    }
  }
  if (config.bridge.enabled && config.bridge.bridges.length > 0) {
    badges.push(`${config.bridge.bridges.length} Bridge`);
  }
  if (config.p2p.enabled && config.p2p.links.length > 0) {
    badges.push("P2P /30");
  }
  if (config.hotspot.enabled) {
    badges.push("Hotspot Voucher");
  }
  if (config.pppoeServer.enabled) {
    badges.push("PPPoE Server");
  }
  return badges;
}

function TemplateCard({
  tpl,
  isSelected,
  onSelect,
  onDelete,
}: {
  tpl: SetupTemplate;
  isSelected: boolean;
  onSelect: (tpl: SetupTemplate) => void;
  onDelete?: (id: string, name: string) => void;
}) {
  const badges = getModuleBadges(tpl.config);

  return (
    <Card
      className={`transition-all hover:border-primary/60 ${
        isSelected ? "border-primary ring-2 ring-primary/20" : ""
      }`}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                tpl.isBuiltIn
                  ? "bg-primary/10 text-primary"
                  : "bg-secondary text-foreground"
              }`}
            >
              <CategoryIcon category={tpl.category} isBuiltIn={tpl.isBuiltIn} />
            </div>
            <div>
              <CardTitle className="text-base">{tpl.name}</CardTitle>
            </div>
          </div>
          {tpl.isBuiltIn ? (
            <Badge variant="secondary">Preset</Badge>
          ) : (
            onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => onDelete(tpl.id, tpl.name)}
                title="Hapus custom template"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )
          )}
        </div>
        {tpl.description && (
          <CardDescription className="pt-1 text-xs leading-relaxed">
            {tpl.description}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <Badge key={b} variant="outline" className="text-[11px]">
              {b}
            </Badge>
          ))}
        </div>
        <Button
          type="button"
          size="sm"
          variant={isSelected ? "default" : "secondary"}
          className="w-full"
          onClick={() => onSelect(tpl)}
        >
          {tpl.isBuiltIn ? "Gunakan Template Ini" : "Gunakan Custom Template"}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}

export function TemplateSelector({
  templates,
  selectedTemplateId,
  onSelectTemplate,
  onStartEmpty,
  onDeleteCustomTemplate,
}: TemplateSelectorProps) {
  const builtIn = templates.filter((t) => t.isBuiltIn);
  const custom = templates.filter((t) => !t.isBuiltIn);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Pilih Template Konfigurasi</h2>
          <p className="text-sm text-muted-foreground">
            Pilih preset siap pakai agar interface dan parameter otomatis
            terisi, atau mulai dari konfigurasi kosong.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onStartEmpty}>
          <SlidersHorizontal className="mr-2 h-4 w-4" />
          Mulai dari Kosong
        </Button>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-medium text-muted-foreground">
          Preset Bawaan (Siap Pakai)
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          {builtIn.map((tpl) => (
            <TemplateCard
              key={tpl.id}
              tpl={tpl}
              isSelected={selectedTemplateId === tpl.id}
              onSelect={onSelectTemplate}
            />
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-medium text-muted-foreground">
          Custom Template Tersimpan ({custom.length})
        </h3>
        {custom.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-6 text-center text-sm text-muted-foreground">
              Belum ada custom template tersimpan. Anda dapat menyimpan
              konfigurasi di langkah berikutnya sebagai template baru.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {custom.map((tpl) => (
              <TemplateCard
                key={tpl.id}
                tpl={tpl}
                isSelected={selectedTemplateId === tpl.id}
                onSelect={onSelectTemplate}
                onDelete={onDeleteCustomTemplate}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
