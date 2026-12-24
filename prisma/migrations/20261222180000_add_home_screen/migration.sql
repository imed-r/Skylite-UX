-- CreateTable
CREATE TABLE "home_dinners" (
    "date" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "source" TEXT,
    "minutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "home_dinners_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "home_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "home_settings_pkey" PRIMARY KEY ("key")
);
