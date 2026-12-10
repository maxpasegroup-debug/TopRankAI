-- CreateTable
CREATE TABLE "StudyDream" (
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "aspiration" TEXT NOT NULL,
    "level" "PreparationLevel" NOT NULL DEFAULT 'INTERMEDIATE',
    "targetDate" DATE,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "plan" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudyDream_pkey" PRIMARY KEY ("userId","code")
);

-- CreateTable
CREATE TABLE "BrainSession" (
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "seed" INTEGER NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "correct" INTEGER,

    CONSTRAINT "BrainSession_pkey" PRIMARY KEY ("userId","day")
);

-- CreateTable
CREATE TABLE "StudioRecording" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "StudioRecording_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AudioSession" (
    "userId" TEXT NOT NULL,
    "recordingId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "unlockedDay" TEXT NOT NULL,

    CONSTRAINT "AudioSession_pkey" PRIMARY KEY ("userId","recordingId")
);

-- CreateTable
CREATE TABLE "AudioPass" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "start" TIMESTAMP(3) NOT NULL,
    "end" TIMESTAMP(3) NOT NULL,
    "monthly" INTEGER NOT NULL,
    "purchased" INTEGER NOT NULL,
    "earned" INTEGER NOT NULL,

    CONSTRAINT "AudioPass_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberInvite" (
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,

    CONSTRAINT "MemberInvite_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "InviteAttribution" (
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,

    CONSTRAINT "InviteAttribution_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "RewardUse" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "operation" TEXT NOT NULL,

    CONSTRAINT "RewardUse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AudioPass_userId_end_idx" ON "AudioPass"("userId", "end");

-- CreateIndex
CREATE UNIQUE INDEX "MemberInvite_code_key" ON "MemberInvite"("code");

-- CreateIndex
CREATE UNIQUE INDEX "RewardUse_userId_operation_chargeId_key" ON "RewardUse"("userId", "operation", "chargeId");

-- AddForeignKey
ALTER TABLE "StudyDream" ADD CONSTRAINT "StudyDream_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrainSession" ADD CONSTRAINT "BrainSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AudioSession" ADD CONSTRAINT "AudioSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AudioSession" ADD CONSTRAINT "AudioSession_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "StudioRecording"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AudioPass" ADD CONSTRAINT "AudioPass_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberInvite" ADD CONSTRAINT "MemberInvite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InviteAttribution" ADD CONSTRAINT "InviteAttribution_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InviteAttribution" ADD CONSTRAINT "InviteAttribution_code_fkey" FOREIGN KEY ("code") REFERENCES "MemberInvite"("code") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RewardUse" ADD CONSTRAINT "RewardUse_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
