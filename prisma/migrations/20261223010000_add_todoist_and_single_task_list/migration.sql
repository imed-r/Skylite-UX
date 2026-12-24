-- CreateTable
CREATE TABLE "todoist_connection" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "tasksProjectId" TEXT NOT NULL,
    "shoppingProjectId" TEXT NOT NULL,
    "syncToken" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "todoist_connection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "todoist_links" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "localId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "done" BOOLEAN NOT NULL DEFAULT false,
    "dueAt" TIMESTAMP(3),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "doneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "todoist_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "todoist_links_localId_key" ON "todoist_links"("localId");


-- One shared task list replaces the column per person. Existing tasks move into it.
INSERT INTO "todo_columns" ("id", "name", "order", "isDefault", "userId", "updatedAt")
VALUES ('family-tasks', 'Tasks', 0, true, NULL, CURRENT_TIMESTAMP);
UPDATE "todos" SET "todoColumnId" = 'family-tasks';
DELETE FROM "todo_columns" WHERE "id" <> 'family-tasks';
