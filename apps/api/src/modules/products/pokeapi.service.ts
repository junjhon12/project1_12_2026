import type { PokemonMetadata } from "@prisma/client";
import { z } from "zod";
import { AppError, Errors } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";
import { prisma } from "../../lib/prisma.js";

const POKEAPI_BASE_URL = "https://pokeapi.co/api/v2/pokemon";
const REQUEST_TIMEOUT_MS = 8_000;

const PokeApiResponseSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  sprites: z.object({
    front_default: z.string().url().nullable(),
    other: z
      .object({
        "official-artwork": z
          .object({
            front_default: z.string().url().nullable(),
          })
          .optional(),
      })
      .optional(),
  }),
  types: z
    .array(
      z.object({
        slot: z.number().int(),
        type: z.object({
          name: z.string().min(1),
        }),
      })
    )
    .min(1),
});

function formatDisplayName(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function getOrFetchPokemonMetadata(
  pokemonId: number
): Promise<PokemonMetadata> {
  const cached = await prisma.pokemonMetadata.findUnique({
    where: { id: pokemonId },
  });

  if (cached) {
    return cached;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${POKEAPI_BASE_URL}/${pokemonId}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
  } catch (err: unknown) {
    logger.error({ err, pokemonId }, "PokéAPI request failed");
    throw new AppError(
      502,
      "INTERNAL_ERROR",
      "Unable to reach PokéAPI to cache Pokémon metadata"
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 404) {
    throw Errors.notFound(`Pokémon #${pokemonId} was not found in PokéAPI`);
  }

  if (!response.ok) {
    logger.error(
      { status: response.status, pokemonId },
      "Unexpected PokéAPI HTTP status"
    );
    throw new AppError(
      502,
      "INTERNAL_ERROR",
      "PokéAPI returned an unexpected error"
    );
  }

  const rawBody: unknown = await response.json();
  const parsed = PokeApiResponseSchema.safeParse(rawBody);

  if (!parsed.success) {
    logger.error(
      { issues: parsed.error.issues, pokemonId },
      "PokéAPI payload failed schema validation"
    );
    throw new AppError(
      502,
      "INTERNAL_ERROR",
      "Received invalid metadata format from PokéAPI"
    );
  }

  const data = parsed.data;
  const fallbackSprite = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${data.id}.png`;
  const spriteUrl = data.sprites.front_default ?? fallbackSprite;
  const artworkUrl =
    data.sprites.other?.["official-artwork"]?.front_default ?? spriteUrl;
  const types = [...data.types]
    .sort((a, b) => a.slot - b.slot)
    .map((entry) => entry.type.name);

  return prisma.pokemonMetadata.upsert({
    where: { id: data.id },
    update: {
      name: data.name,
      displayName: formatDisplayName(data.name),
      spriteUrl,
      artworkUrl,
      types,
      fetchedAt: new Date(),
    },
    create: {
      id: data.id,
      name: data.name,
      displayName: formatDisplayName(data.name),
      spriteUrl,
      artworkUrl,
      types,
    },
  });
}