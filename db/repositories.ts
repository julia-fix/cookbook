import type { Client } from "pg";

export type CreateUserInput = {
  email: string;
  username: string;
  displayName: string;
};

export type CreateRecipeInput = {
  authorId: string;
  title: string;
  locale?: "en" | "ru";
  visibility: "private" | "friends" | "public";
  shortDescription?: string;
  ingredientsPreview?: unknown;
  steps?: unknown;
};

export async function createUser(
  client: Client,
  input: CreateUserInput,
): Promise<{ id: string }> {
  const result = await client.query<{ id: string }>(
    `
      insert into users(email, username, display_name)
      values($1, $2, $3)
      returning id
    `,
    [input.email, input.username, input.displayName],
  );
  return result.rows[0];
}

export async function createRecipe(
  client: Client,
  input: CreateRecipeInput,
): Promise<{ id: string }> {
  const result = await client.query<{ id: string }>(
    `
      with created_recipe as (
        insert into recipes(
          author_id, visibility, source_locale
        )
        values($1, $2, $3)
        returning id
      )
      insert into recipe_translations(
        recipe_id, locale, title, short_description, ingredients_json, steps_json
      )
      select
        id,
        $3,
        $4,
        $5,
        coalesce($6::jsonb, '[]'::jsonb),
        coalesce($7::jsonb, '[]'::jsonb)
      from created_recipe
      returning recipe_id as id
    `,
    [
      input.authorId,
      input.visibility,
      input.locale ?? "en",
      input.title,
      input.shortDescription ?? null,
      input.ingredientsPreview ? JSON.stringify(input.ingredientsPreview) : null,
      input.steps ? JSON.stringify(input.steps) : null,
    ],
  );
  return result.rows[0];
}

export async function createFriendshipRequest(
  client: Client,
  requesterId: string,
  addresseeId: string,
): Promise<void> {
  await client.query(
    `
      insert into friendships(requester_id, addressee_id, status)
      values($1, $2, 'pending')
    `,
    [requesterId, addresseeId],
  );
}
