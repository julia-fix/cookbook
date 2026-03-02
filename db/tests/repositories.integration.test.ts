import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { getDatabaseUrl } from "../migrator";
import {
  createFriendshipRequest,
  createRecipe,
  createUser,
} from "../repositories";
import { prepareDatabase } from "./helpers";

describe.sequential("Repository integration", () => {
  it("persists users/recipes and allows nullable ingredient quantities", async () => {
    await prepareDatabase();

    const client = new Client({ connectionString: getDatabaseUrl() });
    await client.connect();
    try {
      const user = await createUser(client, {
        email: "alice@example.com",
        username: "alice",
        displayName: "Alice",
      });

      const recipe = await createRecipe(client, {
        authorId: user.id,
        title: "Tomato Soup",
        visibility: "public",
        ingredientsPreview: [
          { name: "salt", quantity: null, unit: null, note: "to taste" },
        ],
      });

      const ingredientResult = await client.query<{
        ingredients_json: Array<{
          name: string;
          quantity: number | null;
          unit: string | null;
          note: string | null;
        }>;
      }>(
        `
          select ingredients_json
          from recipe_translations
          where recipe_id = $1 and locale = 'en'
        `,
        [recipe.id],
      );

      expect(ingredientResult.rows).toEqual([
        {
          ingredients_json: [
            {
              name: "salt",
              quantity: null,
              unit: null,
              note: "to taste",
            },
          ],
        },
      ]);
    } finally {
      await client.end();
    }
  }, 30000);

  it("enforces unique unordered friendship pair constraint", async () => {
    await prepareDatabase();

    const client = new Client({ connectionString: getDatabaseUrl() });
    await client.connect();
    try {
      const userA = await createUser(client, {
        email: "bob@example.com",
        username: "bob",
        displayName: "Bob",
      });
      const userB = await createUser(client, {
        email: "carol@example.com",
        username: "carol",
        displayName: "Carol",
      });

      await createFriendshipRequest(client, userA.id, userB.id);

      await expect(
        createFriendshipRequest(client, userB.id, userA.id),
      ).rejects.toMatchObject({ code: "23505" });
    } finally {
      await client.end();
    }
  }, 30000);
});
