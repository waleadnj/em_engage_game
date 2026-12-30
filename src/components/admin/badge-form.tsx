"use client";

import { useState } from "react";
import { saveBadgeForm } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { BadgeIcon } from "@/components/badge-icon";
import { BADGE_ICONS, RULE_TYPES, RULES, type BadgeIconName, type RuleType } from "@/lib/badge-rules";
import type { BadgeForEditing } from "@/server/services/rewards";

type Choice = { id: string; title: string };

export function BadgeForm({ badge, trails, maps }: { badge?: BadgeForEditing; trails: Choice[]; maps: Choice[] }) {
  const rule = badge?.criteria;
  const [type, setType] = useState<RuleType>(rule?.type ?? "missions_completed");
  const [icon, setIcon] = useState<BadgeIconName>(badge?.icon ?? "star");
  const prefix = badge?.id ?? "new";
  const { needs } = RULES[type];
  const field = (name: string) => ({ id: `${prefix}-${name}`, name, className: "input mt-1.5" });
  const label = (name: string, text: string) => (
    <label htmlFor={`${prefix}-${name}`} className="font-semibold">
      {text}
    </label>
  );
  return (
    <ActionForm action={saveBadgeForm} values={badge ? { id: badge.id } : {}} announce className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <div>
          {label("name", "Name")}
          <input {...field("name")} required maxLength={40} defaultValue={badge?.name} />
        </div>
        <div>
          {label("description", "How it's earned, in your words")}
          <input {...field("description")} required maxLength={160} defaultValue={badge?.description} />
        </div>
      </div>
      <div className="grid items-end gap-4 sm:grid-cols-[2fr_2fr_auto]">
        <div>
          {label("type", "Rule")}
          <select {...field("type")} value={type} onChange={(event) => setType(event.target.value as RuleType)}>
            {RULE_TYPES.map((option) => (
              <option key={option} value={option}>
                {RULES[option].label}
              </option>
            ))}
          </select>
        </div>
        {needs === "count" && (
          <div>
            {label("count", "How many")}
            <input {...field("count")} inputMode="numeric" required defaultValue={rule && "count" in rule ? rule.count : 5} />
          </div>
        )}
        {needs === "percent" && (
          <div>
            {label("percent", "Percent right, or better")}
            <input {...field("percent")} inputMode="numeric" required defaultValue={rule?.type === "quiz_score" ? rule.minPercent : 80} />
          </div>
        )}
        {needs === "trail" && (
          <div>
            {label("trail", "Trail")}
            <select {...field("trail")} defaultValue={rule?.type === "trail_completed" ? rule.missionId : undefined}>
              {trails.map((trail) => (
                <option key={trail.id} value={trail.id}>
                  {trail.title}
                </option>
              ))}
            </select>
          </div>
        )}
        {needs === "map" && (
          <div>
            {label("map", "Campus")}
            <select {...field("map")} defaultValue={rule?.type === "map_explored" ? rule.mapId : undefined}>
              {maps.map((map) => (
                <option key={map.id} value={map.id}>
                  {map.title}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex items-end gap-3">
          <div>
            {label("icon", "Picture")}
            <select {...field("icon")} value={icon} onChange={(event) => setIcon(event.target.value as BadgeIconName)}>
              {Object.entries(BADGE_ICONS).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <BadgeIcon icon={icon} earned />
        </div>
      </div>
      <button className={badge ? "btn-quiet justify-self-start" : "btn justify-self-start"}>{badge ? "Save badge" : "Add badge"}</button>
    </ActionForm>
  );
}
