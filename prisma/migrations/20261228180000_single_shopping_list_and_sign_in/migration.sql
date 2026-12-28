-- One shared shopping list replaces a list per store. Items keep their order, store by store.
UPDATE "shopping_list_items" AS item
SET "order" = sorted."position",
    "name" = CASE WHEN COALESCE(item."unit", '') = '' THEN item."name" ELSE item."name" || ' (' || item."unit" || ')' END
FROM (
    SELECT i."id", ROW_NUMBER() OVER (ORDER BY l."order", l."createdAt", i."order") - 1 AS "position"
    FROM "shopping_list_items" i
    JOIN "shopping_lists" l ON l."id" = i."shoppingListId"
) AS sorted
WHERE sorted."id" = item."id";

ALTER TABLE "shopping_list_items" DROP CONSTRAINT "shopping_list_items_shoppingListId_fkey";
ALTER TABLE "shopping_list_items" DROP COLUMN "shoppingListId", DROP COLUMN "unit";
DROP TABLE "shopping_lists";

-- Sections in Todoist are no longer followed. They stay there untouched.
DELETE FROM "todoist_links" WHERE "kind" = 'list';

-- AlterTable
ALTER TABLE "todoist_connection" ADD COLUMN "refreshToken" TEXT,
ADD COLUMN "clientId" TEXT,
ADD COLUMN "expiresAt" TIMESTAMP(3);

-- Mealie and Tandoor now only plan meals
DELETE FROM "integrations" WHERE "types" = ARRAY['shopping'];
UPDATE "integrations" SET "types" = array_remove("types", 'shopping');
