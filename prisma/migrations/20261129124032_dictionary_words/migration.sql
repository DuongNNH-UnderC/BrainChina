-- CreateTable
CREATE TABLE `words` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `hanzi` VARCHAR(100) NOT NULL,
    `pinyin` VARCHAR(200) NOT NULL,
    `meaning_vi` VARCHAR(1000) NOT NULL,
    `part_of_speech` VARCHAR(50) NULL,
    `example` VARCHAR(2000) NULL,
    `note` TEXT NULL,
    `level` INTEGER NOT NULL DEFAULT 0,
    `due_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_reviewed_at` DATETIME(3) NULL,
    `last_correct` BOOLEAN NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `deleted_at` DATETIME(3) NULL,

    INDEX `words_user_id_deleted_at_idx`(`user_id`, `deleted_at`),
    INDEX `words_user_id_due_at_idx`(`user_id`, `due_at`),
    UNIQUE INDEX `words_user_id_hanzi_pinyin_key`(`user_id`, `hanzi`, `pinyin`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `words` ADD CONSTRAINT `words_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
