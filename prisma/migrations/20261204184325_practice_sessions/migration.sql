-- CreateTable
CREATE TABLE `practice_sessions` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `direction` ENUM('zh_vi', 'vi_zh') NOT NULL,
    `mode` ENUM('choice', 'typed') NOT NULL,
    `source` ENUM('due', 'random') NOT NULL,
    `requested_count` INTEGER NOT NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finished_at` DATETIME(3) NULL,

    INDEX `practice_sessions_user_id_started_at_idx`(`user_id`, `started_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_questions` (
    `id` CHAR(36) NOT NULL,
    `session_id` CHAR(36) NOT NULL,
    `word_id` CHAR(36) NOT NULL,
    `position` INTEGER NOT NULL,
    `hanzi` VARCHAR(100) NOT NULL,
    `pinyin` VARCHAR(200) NOT NULL,
    `meaning_vi` VARCHAR(1000) NOT NULL,

    UNIQUE INDEX `practice_questions_session_id_position_key`(`session_id`, `position`),
    UNIQUE INDEX `practice_questions_session_id_word_id_key`(`session_id`, `word_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_choices` (
    `id` CHAR(36) NOT NULL,
    `question_id` CHAR(36) NOT NULL,
    `word_id` CHAR(36) NOT NULL,
    `position` INTEGER NOT NULL,
    `hanzi` VARCHAR(100) NOT NULL,
    `pinyin` VARCHAR(200) NOT NULL,
    `meaning_vi` VARCHAR(1000) NOT NULL,

    UNIQUE INDEX `practice_choices_question_id_position_key`(`question_id`, `position`),
    UNIQUE INDEX `practice_choices_question_id_word_id_key`(`question_id`, `word_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `practice_answers` (
    `id` CHAR(36) NOT NULL,
    `session_id` CHAR(36) NOT NULL,
    `question_id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `word_id` CHAR(36) NOT NULL,
    `is_correct` BOOLEAN NOT NULL,
    `user_answer` VARCHAR(2000) NULL,
    `answered_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `practice_answers_question_id_key`(`question_id`),
    INDEX `practice_answers_user_id_answered_at_idx`(`user_id`, `answered_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `practice_sessions` ADD CONSTRAINT `practice_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_questions` ADD CONSTRAINT `practice_questions_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `practice_sessions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_questions` ADD CONSTRAINT `practice_questions_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_choices` ADD CONSTRAINT `practice_choices_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `practice_questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_choices` ADD CONSTRAINT `practice_choices_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_answers` ADD CONSTRAINT `practice_answers_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `practice_sessions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_answers` ADD CONSTRAINT `practice_answers_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `practice_questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_answers` ADD CONSTRAINT `practice_answers_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `practice_answers` ADD CONSTRAINT `practice_answers_word_id_fkey` FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
