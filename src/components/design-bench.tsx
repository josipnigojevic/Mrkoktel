"use client";

import {
  Bookmark,
  Check,
  ChevronDown,
  Clipboard,
  FlaskConical,
  Leaf,
  Lock,
  LockOpen,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { GeneratedCocktail, GenerationResult, Modification } from "@/domain";

type Option = { id: string; name: string; description?: string; family?: string };
type Unit = "ml" | "oz" | "parts";
type ScaleValue = 0.5 | 1 | 2;

const MODIFICATIONS: { id: Modification; label: string }[] = [
  { id: "drier", label: "Drier" },
  { id: "sweeter", label: "Sweeter" },
  { id: "stronger", label: "Stronger" },
  { id: "weaker", label: "Lower strength" },
  { id: "more-acidic", label: "Brighter" },
  { id: "more-bitter", label: "More bitter" },
  { id: "richer", label: "Richer" },
  { id: "lighter", label: "Lighter" },
  { id: "more-aromatic", label: "More aromatic" },
  { id: "more-refreshing", label: "More refreshing" },
  { id: "more-complex", label: "More complex" },
  { id: "simpler", label: "Simpler" },
];

const savedKey = "mr-koktel:generated:v1";

function formatQuantity(amountMl: number, unit: Unit, scale: ScaleValue, smallestMl: number) {
  const amount = amountMl * scale;
  if (unit === "oz") return `${(amount / 29.5735).toFixed(amount < 30 ? 2 : 1)} oz`;
  if (unit === "parts") return `${Number((amountMl / smallestMl).toFixed(2))} pt`;
  return `${Number(amount.toFixed(1))} ml`;
}

function metric(value: number | null, suffix = "") {
  return value === null ? "Unknown" : `${Number(value.toFixed(1))}${suffix}`;
}

export function DesignBench({
  archetypes,
  ingredients,
  initialAvailable,
}: {
  archetypes: Option[];
  ingredients: Option[];
  initialAvailable: string[];
}) {
  const [seed, setSeed] = useState("night-service-01");
  const [archetype, setArchetype] = useState("");
  const [anchor, setAnchor] = useState("");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [inventoryOnly, setInventoryOnly] = useState(initialAvailable.length > 0);
  const [experimental, setExperimental] = useState(false);
  const [result, setResult] = useState<GeneratedCocktail | null>(null);
  const [failure, setFailure] = useState("");
  const [pending, setPending] = useState(false);
  const [locks, setLocks] = useState<string[]>([]);
  const [unit, setUnit] = useState<Unit>("ml");
  const [scale, setScale] = useState<ScaleValue>(1);
  const [saved, setSaved] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(initialAvailable.length > 0);

  const groupedIngredients = useMemo(() => {
    const families = new Map<string, Option[]>();
    for (const ingredient of ingredients) {
      const key = ingredient.family ?? "other";
      families.set(key, [...(families.get(key) ?? []), ingredient]);
    }
    return [...families].sort(([a], [b]) => a.localeCompare(b));
  }, [ingredients]);

  async function generate(modifications: Modification[] = [], preserveLocks = false) {
    setPending(true);
    setFailure("");
    setSaved(false);
    const effectiveSeed = modifications.length > 0
      ? `${seed}:${modifications.join("+")}:${result?.seed ?? "new"}`
      : preserveLocks
        ? `${seed}:regenerate:${result?.seed ?? "new"}`
        : seed;
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seed: effectiveSeed,
          constraints: {
            archetypeIds: archetype ? [archetype] : undefined,
            requiredIngredientIds: anchor ? [anchor] : undefined,
            excludedIngredientIds: excluded,
            availableIngredientIds: inventoryOnly && initialAvailable.length > 0 ? initialAvailable : undefined,
            locks: preserveLocks && result
              ? result.components.filter((item) => locks.includes(item.ingredientId)).map((item) => ({ ingredientId: item.ingredientId }))
              : undefined,
            modifications,
            allowExperimental: experimental,
            reservedNames: result ? [result.name] : undefined,
          },
        }),
      });
      const data = await response.json() as GenerationResult | { error: string };
      if ("ok" in data && data.ok) {
        setResult(data.cocktail);
        setLocks((current) => current.filter((id) => data.cocktail.components.some((item) => item.ingredientId === id)));
      } else {
        setFailure("error" in data ? data.error : data.message);
      }
    } catch {
      setFailure("The generator could not be reached. Check the local service and try again.");
    } finally {
      setPending(false);
    }
  }

  function toggleExcluded(id: string) {
    setExcluded((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    if (anchor === id) setAnchor("");
  }

  function toggleLock(id: string) {
    setLocks((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function saveRecipe() {
    if (!result) return;
    try {
      const current = JSON.parse(localStorage.getItem(savedKey) ?? "[]") as GeneratedCocktail[];
      const next = [result, ...current.filter((item) => !(item.seed === result.seed && item.generatorVersion === result.generatorVersion))].slice(0, 50);
      localStorage.setItem(savedKey, JSON.stringify(next));
      setSaved(true);
    } catch {
      setFailure("This browser did not allow the recipe to be saved locally.");
    }
  }

  async function copyRecipe() {
    if (!result) return;
    const lines = [
      result.name,
      ...result.components.map((item) => `${item.amountMl} ml ${item.ingredientName}`),
      `${result.technique}; serve in ${result.glassware}${result.ice === "none" ? "" : ` over ${result.ice}`}.`,
      result.garnish ? `Procedural garnish: ${result.garnish.name}.` : "No garnish recommendation generated.",
      `Seed ${result.seed} · ${result.generatorVersion}`,
    ];
    await navigator.clipboard.writeText(lines.join("\n")).catch(() => setFailure("Clipboard access was not available."));
  }

  const smallestMl = result ? Math.min(...result.components.map((item) => item.amountMl)) : 1;

  return (
    <div className="design-bench">
      <aside className="design-controls card" aria-label="Cocktail design constraints">
        <div className="bench-heading">
          <span><FlaskConical size={18} /></span>
          <div><p className="eyebrow">01 / Brief</p><h2>Design controls</h2></div>
        </div>

        <fieldset className="control-group">
          <legend>Structure</legend>
          <div className="archetype-options">
            <label className={!archetype ? "is-selected" : ""}><input type="radio" name="archetype" checked={!archetype} onChange={() => setArchetype("")} /><b>Engine selects</b><small>Search every viable family</small></label>
            {archetypes.map((item) => <label key={item.id} className={archetype === item.id ? "is-selected" : ""}><input type="radio" name="archetype" checked={archetype === item.id} onChange={() => setArchetype(item.id)} /><b>{item.name}</b><small>{item.description}</small></label>)}
          </div>
        </fieldset>

        <label className="control-label" htmlFor="anchor-ingredient">Anchor ingredient <small>Optional hard requirement</small></label>
        <select id="anchor-ingredient" className="bench-select" value={anchor} onChange={(event) => setAnchor(event.target.value)}>
          <option value="">Let the engine choose</option>
          {groupedIngredients.map(([family, items]) => <optgroup key={family} label={family}>{items.map((item) => <option key={item.id} value={item.id} disabled={excluded.includes(item.id)}>{item.name}</option>)}</optgroup>)}
        </select>

        <button className="advanced-toggle" type="button" aria-expanded={advancedOpen} onClick={() => setAdvancedOpen((value) => !value)}>
          Advanced constraints <ChevronDown size={16} />
        </button>
        {advancedOpen && <div className="advanced-controls">
          <div>
            <span className="control-label">Never use <small>{excluded.length} excluded</small></span>
            <div className="exclude-grid">
              {ingredients.map((item) => <label key={item.id} className={excluded.includes(item.id) ? "is-excluded" : ""}><input type="checkbox" checked={excluded.includes(item.id)} onChange={() => toggleExcluded(item.id)} /><span>{excluded.includes(item.id) && <Check size={11} />}</span>{item.name}</label>)}
            </div>
          </div>
          {initialAvailable.length > 0 && <label className="switch-line"><input type="checkbox" checked={inventoryOnly} onChange={(event) => setInventoryOnly(event.target.checked)} /><span /><b>Use only my bar</b><small>{initialAvailable.length} recognized engine ingredients</small></label>}
          <label className="switch-line"><input type="checkbox" checked={experimental} onChange={(event) => setExperimental(event.target.checked)} /><span /><b>Allow experimental</b><small>Permit the lowest reviewed confidence tier</small></label>
        </div>}

        <label className="control-label" htmlFor="generator-seed">Reproducible seed <small>Same input, same result</small></label>
        <input id="generator-seed" className="bench-input mono" value={seed} maxLength={160} onChange={(event) => setSeed(event.target.value)} />
        <button className="button button-full generate-button" type="button" disabled={pending || !seed.trim()} onClick={() => generate()}>
          {pending ? <RefreshCw className="spin" size={17} /> : <Sparkles size={17} />} {pending ? "Evaluating candidates…" : "Generate cocktail"}
        </button>
        <p className="fineprint bench-fineprint"><ShieldCheck size={13} /> No prompt, model or AI service is called. Generation is local, versioned and deterministic.</p>
      </aside>

      <section className="design-result" aria-live="polite" aria-busy={pending}>
        {!result && !failure && <div className="empty-result card">
          <div className="empty-orbit"><Sparkles size={25} /></div>
          <p className="eyebrow">02 / Result</p>
          <h2>Your recipe will arrive with its receipts.</h2>
          <p>Every result includes exact measures, service, calculated balance, score components, confidence, source-data gaps and the seed required to reproduce it.</p>
          <div className="empty-checks"><span><Check size={13} /> Structural validation</span><span><Check size={13} /> Physical compatibility</span><span><Check size={13} /> Flavor evidence</span><span><Check size={13} /> Balance windows</span></div>
        </div>}
        {failure && <div className="generator-failure card" role="alert"><p className="eyebrow">No valid result</p><h2>The constraints could not produce a passing drink.</h2><p>{failure}</p><button className="button button-secondary button-small" type="button" onClick={() => setFailure("")}>Revise the brief</button></div>}
        {result && <>
          <article className="generated-recipe card">
            <header className="generated-head">
              <div><p className="eyebrow">02 / Generated recipe</p><span className={`confidence confidence-${result.confidence}`}>{result.confidence} confidence</span><h2>{result.name}</h2><p>{result.description}</p></div>
              <div className="generated-actions">
                <button type="button" className="icon-button" aria-label="Copy recipe" onClick={copyRecipe}><Clipboard size={16} /></button>
                <button type="button" className="icon-button" aria-label="Save recipe in this browser" onClick={saveRecipe}><Bookmark size={16} fill={saved ? "currentColor" : "none"} /></button>
              </div>
            </header>

            <div className="recipe-toolbar">
              <div className="segmented" aria-label="Recipe scale">{([0.5, 1, 2] as ScaleValue[]).map((value) => <button type="button" className={scale === value ? "is-active" : ""} key={value} onClick={() => setScale(value)}>{value === .5 ? "Test" : value === 1 ? "Full" : "Double"}</button>)}</div>
              <div className="segmented" aria-label="Measurement unit">{(["ml", "oz", "parts"] as Unit[]).map((value) => <button type="button" className={unit === value ? "is-active" : ""} key={value} onClick={() => setUnit(value)}>{value}</button>)}</div>
            </div>

            <ol className="generated-components">
              {result.components.map((item, index) => <li key={`${item.slotId}:${item.ingredientId}`}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div><b>{item.ingredientName}</b><small>{item.assignedRole} · {item.additionStage}</small></div>
                <strong>{formatQuantity(item.amountMl, unit, scale, smallestMl)}</strong>
                <button type="button" className={locks.includes(item.ingredientId) ? "is-locked" : ""} onClick={() => toggleLock(item.ingredientId)} aria-label={`${locks.includes(item.ingredientId) ? "Unlock" : "Lock"} ${item.ingredientName}`}>{locks.includes(item.ingredientId) ? <Lock size={14} /> : <LockOpen size={14} />}</button>
              </li>)}
            </ol>
            <div className="service-line"><Scale size={17} /><div><small>Technique & service</small><b>{result.technique.replaceAll("-", " ")} · {result.glassware} · {result.ice === "none" ? "served up" : result.ice.replaceAll("-", " ")}</b></div></div>
            <div className="service-line"><Leaf size={17} /><div><small>Procedural garnish · not canonical source data</small><b>{result.garnish ? result.garnish.name : "No garnish recommended"}</b>{result.garnish && <p>{result.garnish.rationale}</p>}</div></div>
            <div className="recipe-meta"><span>Seed <b className="mono">{result.seed}</b></span><span>Engine <b className="mono">{result.generatorVersion}</b></span><span>Catalog <b className="mono">{result.catalogVersion}</b></span></div>
          </article>

          <div className="adjustment-panel card">
            <div><p className="eyebrow">Rebalance</p><h3>Change direction, not just one number.</h3><p>Each adjustment reruns quantity optimization and every hard check around the recipe.</p></div>
            <div className="adjustment-chips">{MODIFICATIONS.map((item) => <button key={item.id} type="button" disabled={pending} onClick={() => generate([item.id], true)}>{item.label}</button>)}</div>
            <button type="button" className="button button-secondary button-small" disabled={pending} onClick={() => generate([], true)}><RefreshCw size={14} /> Regenerate {locks.length ? `with ${locks.length} locked` : "this family"}</button>
          </div>

          <article className="reasoning-card card">
            <p className="eyebrow">03 / Why this works</p>
            <h3>{result.whyThisWorks}</h3>
            <div className="technical-metrics">
              <span><small>Finished ABV</small><b>{metric(result.balance.abvPercent, "%")}</b></span>
              <span><small>Final volume</small><b>{metric(result.balance.finalVolumeMl, " ml")}</b></span>
              <span><small>Dilution</small><b>{metric(result.balance.finalWaterShare * 100, "%")}</b></span>
              <span><small>Sugar</small><b>{metric(result.balance.sugarGPerL, " g/L")}</b></span>
              <span><small>Acid</small><b>{metric(result.balance.acidGPerL, " g/L")}</b></span>
              <span><small>Data completeness</small><b>{metric(result.balance.dataCompleteness * 100, "%")}</b></span>
            </div>
            <details className="decision-trace">
              <summary>Open complete decision trace <ChevronDown size={15} /></summary>
              <div>
                <p><b>Archetype:</b> {result.archetypeName} ({result.archetypeId})</p>
                <p><b>Candidate search:</b> {result.trace.candidateCount} accepted; {result.trace.rejectedCandidateCount} rejected.</p>
                <p><b>Flavor evidence:</b> score {result.trace.flavor.score.toFixed(2)}, coverage {(result.trace.flavor.coverage * 100).toFixed(0)}%, {result.trace.flavor.strongestPairs.length} strongest pairs, {result.trace.flavor.bridges.length} bridge ingredients.</p>
                <p><b>Missing quantified properties:</b> {result.balance.missingProperties.length ? result.balance.missingProperties.join(", ") : "None in this reference record."}</p>
                <div className="score-grid">{Object.entries(result.score).map(([key, value]) => <span key={key}><small>{key.replaceAll(/([A-Z])/g, " $1")}</small><b>{value.toFixed(1)}</b></span>)}</div>
                {Object.keys(result.trace.rejectionReasons).length > 0 && <div className="rejection-list"><small>Rejected search paths</small>{Object.entries(result.trace.rejectionReasons).map(([key, value]) => <span key={key}><b>{key.replaceAll("_", " ")}</b><em>{value}</em></span>)}</div>}
              </div>
            </details>
          </article>
          {saved && <p className="save-notice" role="status"><Check size={14} /> Saved in this browser.</p>}
        </>}
      </section>
    </div>
  );
}
