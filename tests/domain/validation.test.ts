import { describe, expect, it } from "vitest";
import {
  REFERENCE_CATALOG,
  asIngredientId,
  validatePhysicalAndTechnique,
  type GeneratedComponent,
  type IngredientId,
} from "@/domain";

const ingredients = new Map(REFERENCE_CATALOG.ingredients.map((item) => [item.id, item]));

const component = (
  ingredientId: IngredientId,
  role: GeneratedComponent["assignedRole"],
  stage: GeneratedComponent["additionStage"] = "pre-chill",
): GeneratedComponent => ({
  ingredientId,
  ingredientName: ingredients.get(ingredientId)?.name ?? ingredientId,
  slotId: role,
  assignedRole: role,
  amountMl: role === "base" ? 45 : 20,
  additionStage: stage,
});

describe("physical and technique validation", () => {
  it("rejects uncontrolled dairy and acid", () => {
    const issues = validatePhysicalAndTechnique([
      component(asIngredientId("cream"), "texture"),
      component(asIngredientId("lemon-juice"), "acid"),
    ], ingredients, "shake");
    expect(issues).toContainEqual(expect.objectContaining({ code: "UNCONTROLLED_ACID_DAIRY", severity: "error" }));
  });

  it("rejects carbonated ingredients inside a sealed shaken recipe", () => {
    const issues = validatePhysicalAndTechnique([
      component(asIngredientId("london-dry-gin"), "base"),
      component(asIngredientId("soda-water"), "lengthener", "pre-chill"),
    ], ingredients, "shake");
    expect(issues.map((item) => item.code)).toContain("CARBONATION_UNSAFE_TECHNIQUE");
  });

  it("accepts a sparkling top added after shaking the core", () => {
    const issues = validatePhysicalAndTechnique([
      component(asIngredientId("london-dry-gin"), "base"),
      component(asIngredientId("lemon-juice"), "acid"),
      component(asIngredientId("soda-water"), "lengthener", "post-chill"),
    ], ingredients, "shake-and-top");
    expect(issues.filter((item) => item.severity === "error")).toEqual([]);
  });

  it("requires aeration for whole egg", () => {
    const issues = validatePhysicalAndTechnique([
      component(asIngredientId("whole-egg"), "texture"),
      component(asIngredientId("bourbon"), "base"),
    ], ingredients, "stir");
    expect(issues.map((item) => item.code)).toContain("EGG_REQUIRES_AERATION");
  });
});
