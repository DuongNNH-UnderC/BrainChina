import { Router } from 'express';
import { z } from 'zod';
import type { WordInput, WordRepository } from './types.ts';
import { DuplicateWordError } from './types.ts';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Nội dung không được vượt quá ${max} ký tự.`)
    .nullish()
    .transform((value) => value || null);

const wordSchema = z
  .object({
    hanzi: z.string().trim().min(1, 'Vui lòng nhập chữ Hán.').max(100),
    pinyin: z.string().trim().min(1, 'Vui lòng nhập pinyin.').max(200),
    meaningVi: z.string().trim().min(1, 'Vui lòng nhập nghĩa tiếng Việt.').max(1000),
    partOfSpeech: optionalText(50),
    example: optionalText(2000),
    note: optionalText(5000),
  })
  .strict();

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  due: z.enum(['true', 'false']).optional().default('false'),
});

const idSchema = z.string().uuid();

function validationMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Thông tin từ vựng không hợp lệ.';
}

function parseWordInput(value: unknown): WordInput | null {
  const parsed = wordSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function parseId(value: string): string | null {
  const parsed = idSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function wordRouter(repository: WordRepository): Router {
  const router = Router();

  router.get('/', async (request, response, next) => {
    const query = listQuerySchema.safeParse(request.query);

    if (!query.success) {
      response.status(400).json({ message: validationMessage(query.error) });
      return;
    }

    try {
      const result = await repository.list(
        request.authUser!.id,
        query.data.search,
        query.data.due === 'true',
      );
      response.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/', async (request, response, next) => {
    const input = parseWordInput(request.body);

    if (!input) {
      const parsed = wordSchema.safeParse(request.body);
      response.status(400).json({
        message: parsed.success
          ? 'Thông tin từ vựng không hợp lệ.'
          : validationMessage(parsed.error),
      });
      return;
    }

    try {
      const word = await repository.create(request.authUser!.id, input);
      response.status(201).json({ item: word });
    } catch (error) {
      if (error instanceof DuplicateWordError) {
        response.status(409).json({ message: 'Từ này đã có trong từ điển của bạn.' });
        return;
      }

      next(error);
    }
  });

  router.put('/:id', async (request, response, next) => {
    const id = parseId(request.params.id);
    const input = parseWordInput(request.body);

    if (!id) {
      response.status(400).json({ message: 'Mã từ vựng không hợp lệ.' });
      return;
    }

    if (!input) {
      const parsed = wordSchema.safeParse(request.body);
      response.status(400).json({
        message: parsed.success
          ? 'Thông tin từ vựng không hợp lệ.'
          : validationMessage(parsed.error),
      });
      return;
    }

    try {
      const word = await repository.update(request.authUser!.id, id, input);

      if (!word) {
        response.status(404).json({ message: 'Không tìm thấy từ vựng.' });
        return;
      }

      response.status(200).json({ item: word });
    } catch (error) {
      if (error instanceof DuplicateWordError) {
        response.status(409).json({ message: 'Từ này đã có trong từ điển của bạn.' });
        return;
      }

      next(error);
    }
  });

  router.delete('/:id', async (request, response, next) => {
    const id = parseId(request.params.id);

    if (!id) {
      response.status(400).json({ message: 'Mã từ vựng không hợp lệ.' });
      return;
    }

    try {
      const deleted = await repository.softDelete(request.authUser!.id, id, new Date());

      if (!deleted) {
        response.status(404).json({ message: 'Không tìm thấy từ vựng.' });
        return;
      }

      response.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
