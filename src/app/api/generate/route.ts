import { NextResponse } from "next/server";
import { z } from "zod";
import {
  asArchetypeId,
  asIngredientId,
  generateCocktail,
  type GenerationRequest,
  type Modification,
} from "@/domain";
import { hasValidOrigin, rateLimit } from "@/security/http";

export const dynamic = "force-dynamic";

const modificationSchema = z.enum([
  "sweeter",
  "drier",
  "stronger",
  "weaker",
  "more-acidic",
  "less-acidic",
  "more-bitter",
  "less-bitter",
  "richer",
  "lighter",
  "more-aromatic",
  "more-refreshing",
  "more-complex",
  "simpler",
]);

const idList = z.array(z.string().trim().min(1).max(80)).max(80);
const bodySchema = z.object({
  seed: z.union([z.string().trim().min(1).max(160), z.number().finite()]),
  constraints: z.object({
    archetypeIds: idList.max(12).optional(),
    requiredIngredientIds: idList.max(12).optional(),
    excludedIngredientIds: idList.max(40).optional(),
    availableIngredientIds: idList.optional(),
    locks: z.array(z.object({
      ingredientId: z.string().trim().min(1).max(80),
      lockQuantity: z.boolean().optional(),
      amountMl: z.number().positive().max(500).optional(),
    }).strict()).max(12).optional(),
    ingredientCount: z.number().int().min(2).max(8).optional(),
    modifications: z.array(modificationSchema).max(5).optional(),
    allowExperimental: z.boolean().optional(),
    reservedNames: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  }).strict().optional(),
}).strict();

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const limited = rateLimit(request, "generate", 40, 60_000);
  if (!limited.allowed) {
    return NextResponse.json(
      { error: "The design bench is receiving too many requests. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfter) } },
    );
  }
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > 24_000) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid generator request.", fields: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const constraints = input.constraints;
  const generationRequest: GenerationRequest = {
    seed: input.seed,
    constraints: constraints === undefined ? undefined : {
      archetypeIds: constraints.archetypeIds?.map(asArchetypeId),
      requiredIngredientIds: constraints.requiredIngredientIds?.map(asIngredientId),
      excludedIngredientIds: constraints.excludedIngredientIds?.map(asIngredientId),
      availableIngredientIds: constraints.availableIngredientIds?.map(asIngredientId),
      locks: constraints.locks?.map((lock) => ({
        ingredientId: asIngredientId(lock.ingredientId),
        lockQuantity: lock.lockQuantity,
        amountMl: lock.amountMl,
      })),
      ingredientCount: constraints.ingredientCount,
      modifications: constraints.modifications as Modification[] | undefined,
      allowExperimental: constraints.allowExperimental,
      reservedNames: constraints.reservedNames,
    },
  };

  const result = generateCocktail(generationRequest);
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
