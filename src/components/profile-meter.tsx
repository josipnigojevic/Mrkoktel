import type { FlavorProfile } from "@/content/catalog";

const labels: Array<[keyof FlavorProfile, string]> = [
  ["sweetness", "Sweet"],
  ["acidity", "Acid"],
  ["bitterness", "Bitter"],
  ["strength", "Strength"],
  ["body", "Body"],
  ["aroma", "Aroma"]
];

export function ProfileMeter({ profile, compact = false }: { profile: FlavorProfile; compact?: boolean }) {
  return (
    <div className={compact ? "profile-meter profile-compact" : "profile-meter"}>
      {labels.map(([key, label]) => (
        <div className="profile-row" key={key}>
          <span>{label}</span>
          <div
            className="profile-track"
            aria-label={profile[key] === null ? `${label}: unknown` : `${label}: ${profile[key]} out of 100`}
            role={profile[key] === null ? undefined : "meter"}
            aria-valuenow={profile[key] ?? undefined}
            aria-valuemin={profile[key] === null ? undefined : 0}
            aria-valuemax={profile[key] === null ? undefined : 100}
          >
            <i className={profile[key] === null ? "is-unknown" : ""} style={{ width: profile[key] === null ? "100%" : `${profile[key]}%` }} />
          </div>
          {!compact && <b>{profile[key] ?? "—"}</b>}
        </div>
      ))}
    </div>
  );
}
