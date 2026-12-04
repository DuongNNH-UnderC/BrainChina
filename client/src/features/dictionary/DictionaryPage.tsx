import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ApiError } from '../../api/auth.ts';
import type { Word, WordInput } from '../../api/words.ts';
import { createWord, deleteWord, listWords, updateWord } from '../../api/words.ts';

const emptyWord: WordInput = {
  hanzi: '',
  pinyin: '',
  meaningVi: '',
  partOfSpeech: '',
  example: '',
  note: '',
};

export function DictionaryPage() {
  const [searchParams] = useSearchParams();
  const [words, setWords] = useState<Word[]>([]);
  const [search, setSearch] = useState('');
  const [dueOnly, setDueOnly] = useState(() => searchParams.get('due') === 'true');
  const [total, setTotal] = useState(0);
  const [dueTotal, setDueTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingWord, setEditingWord] = useState<Word | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get('due') === 'true') {
      setDueOnly(true);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(
      () => {
        setIsLoading(true);
        setError('');
        void listWords(search, dueOnly)
          .then((result) => {
            if (active) {
              setWords(result.items);
              setTotal(result.total);
              setDueTotal(result.dueTotal);
            }
          })
          .catch(() => {
            if (active) {
              setError('Không thể tải từ điển. Vui lòng thử lại.');
            }
          })
          .finally(() => {
            if (active) {
              setIsLoading(false);
            }
          });
      },
      search ? 180 : 0,
    );

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [search, dueOnly, refreshKey]);

  function openCreateForm() {
    setEditingWord(null);
    setIsFormOpen(true);
  }

  function openEditForm(word: Word) {
    setEditingWord(word);
    setIsFormOpen(true);
  }

  async function handleDelete(word: Word) {
    const confirmed = window.confirm(`Bạn có chắc muốn xóa từ “${word.hanzi}” khỏi từ điển?`);
    if (!confirmed) {
      return;
    }

    setError('');
    try {
      await deleteWord(word.id);
      setRefreshKey((key) => key + 1);
    } catch (deleteError) {
      setError(
        deleteError instanceof ApiError
          ? deleteError.message
          : 'Không thể xóa từ. Vui lòng thử lại.',
      );
    }
  }

  async function handleSave(input: WordInput) {
    if (editingWord) {
      await updateWord(editingWord.id, input);
    } else {
      await createWord(input);
    }

    setIsFormOpen(false);
    setEditingWord(null);
    setRefreshKey((key) => key + 1);
  }

  return (
    <div className="page-content">
      <header className="page-header dictionary-header">
        <div>
          <p className="eyebrow">KHO TỪ VỰNG</p>
          <h1>Từ điển của tôi</h1>
          <p className="muted">Lưu lại từ mới để ôn tập bất cứ khi nào.</p>
        </div>
        <button className="button button-primary" onClick={openCreateForm} type="button">
          <span aria-hidden="true">＋</span> Thêm từ mới
        </button>
      </header>

      <section className="dictionary-panel" aria-label="Danh sách từ vựng">
        <div className="dictionary-toolbar">
          <label className="search-field">
            <span aria-hidden="true">⌕</span>
            <span className="sr-only">Tìm chữ Hán, pinyin hoặc nghĩa</span>
            <input
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm chữ Hán, pinyin hoặc nghĩa..."
              type="search"
              value={search}
            />
          </label>
          <label className="due-filter">
            <input
              checked={dueOnly}
              onChange={(event) => setDueOnly(event.target.checked)}
              type="checkbox"
            />
            <span>Đến hạn ôn</span>
          </label>
          <span className="word-count">
            {total}{' '}
            {dueOnly
              ? search
                ? 'từ đến hạn phù hợp'
                : 'từ đến hạn'
              : search
                ? 'từ phù hợp'
                : 'từ'}
          </span>
          <span className="word-count word-count-due">{dueTotal} từ đến hạn</span>
        </div>

        {error && (
          <div className="dictionary-error" role="alert">
            <span>{error}</span>
            <button onClick={() => setRefreshKey((key) => key + 1)} type="button">
              Thử lại
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="dictionary-message" aria-live="polite">
            <div className="loading-indicator" aria-hidden="true" />
            <p>Đang tải từ điển...</p>
          </div>
        ) : words.length === 0 ? (
          <div className="dictionary-message">
            <span className="empty-icon" aria-hidden="true">
              文
            </span>
            <h2>
              {search
                ? 'Không tìm thấy từ phù hợp'
                : dueOnly
                  ? 'Chưa có từ đến hạn ôn'
                  : 'Từ điển đang trống'}
            </h2>
            <p>
              {search
                ? 'Thử từ khóa khác để tìm trong chữ Hán, pinyin hoặc nghĩa.'
                : dueOnly
                  ? 'Các từ đến hạn ôn sẽ xuất hiện ở đây.'
                  : 'Thêm từ đầu tiên để bắt đầu xây dựng kho từ vựng của bạn.'}
            </p>
            {!search && !dueOnly && (
              <button className="button button-primary" onClick={openCreateForm} type="button">
                Thêm từ mới
              </button>
            )}
          </div>
        ) : (
          <div className="word-list">
            {words.map((word) => (
              <article className="word-card" key={word.id}>
                <div className="word-main">
                  <div className="word-heading">
                    <h2 lang="zh">{word.hanzi}</h2>
                    <span className="word-pinyin">{word.pinyin}</span>
                    {word.level === 0 && <span className="word-badge">Mới</span>}
                    {new Date(word.dueAt).getTime() <= Date.now() && (
                      <span className="word-badge word-badge-due">Đến hạn ôn</span>
                    )}
                  </div>
                  <p className="word-meaning">{word.meaningVi}</p>
                  {(word.partOfSpeech || word.example || word.note) && (
                    <details className="word-details">
                      <summary>Chi tiết</summary>
                      {word.partOfSpeech && <p>Loại từ: {word.partOfSpeech}</p>}
                      {word.example && <p>Ví dụ: {word.example}</p>}
                      {word.note && <p>Ghi chú: {word.note}</p>}
                    </details>
                  )}
                </div>
                <div className="word-actions">
                  <button
                    aria-label={`Sửa từ ${word.hanzi}`}
                    className="icon-button"
                    onClick={() => openEditForm(word)}
                    type="button"
                  >
                    Sửa
                  </button>
                  <button
                    aria-label={`Xóa từ ${word.hanzi}`}
                    className="icon-button icon-button-danger"
                    onClick={() => void handleDelete(word)}
                    type="button"
                  >
                    Xóa
                  </button>
                </div>
              </article>
            ))}
            {total > words.length && (
              <p className="list-limit-hint">
                Đang hiển thị {words.length} trên {total} từ. Hãy tìm kiếm để thu hẹp kết quả.
              </p>
            )}
          </div>
        )}
      </section>

      {isFormOpen && (
        <WordForm
          initialWord={editingWord}
          onClose={() => {
            setIsFormOpen(false);
            setEditingWord(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function WordForm({
  initialWord,
  onClose,
  onSave,
}: {
  initialWord: Word | null;
  onClose: () => void;
  onSave: (input: WordInput) => Promise<void>;
}) {
  const [form, setForm] = useState<WordInput>(
    initialWord
      ? {
          hanzi: initialWord.hanzi,
          pinyin: initialWord.pinyin,
          meaningVi: initialWord.meaningVi,
          partOfSpeech: initialWord.partOfSpeech ?? '',
          example: initialWord.example ?? '',
          note: initialWord.note ?? '',
        }
      : emptyWord,
  );
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSaving(true);

    try {
      await onSave({
        ...form,
        hanzi: form.hanzi.trim(),
        pinyin: form.pinyin.trim(),
        meaningVi: form.meaningVi.trim(),
        partOfSpeech: form.partOfSpeech?.trim() || null,
        example: form.example?.trim() || null,
        note: form.note?.trim() || null,
      });
    } catch (saveError) {
      setError(
        saveError instanceof ApiError
          ? saveError.message
          : 'Không thể lưu từ. Vui lòng kiểm tra kết nối và thử lại.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <section
        aria-labelledby="word-form-title"
        aria-modal="true"
        className="word-modal"
        role="dialog"
      >
        <div className="modal-header">
          <div>
            <p className="eyebrow">{initialWord ? 'CHỈNH SỬA TỪ' : 'THÊM TỪ MỚI'}</p>
            <h2 id="word-form-title">{initialWord ? 'Cập nhật từ vựng' : 'Từ vựng mới'}</h2>
          </div>
          <button aria-label="Đóng" className="modal-close" onClick={onClose} type="button">
            ×
          </button>
        </div>

        <form className="word-form" onSubmit={(event) => void handleSubmit(event)}>
          <label htmlFor="word-hanzi">
            Chữ Hán <span>*</span>
          </label>
          <input
            autoComplete="off"
            autoFocus
            id="word-hanzi"
            lang="zh"
            maxLength={100}
            onChange={(event) => setForm((value) => ({ ...value, hanzi: event.target.value }))}
            placeholder="Ví dụ: 学习"
            required
            spellCheck={false}
            value={form.hanzi}
          />

          <label htmlFor="word-pinyin">
            Pinyin <span>*</span>
          </label>
          <input
            autoComplete="off"
            id="word-pinyin"
            maxLength={200}
            onChange={(event) => setForm((value) => ({ ...value, pinyin: event.target.value }))}
            placeholder="Ví dụ: xuéxí"
            required
            value={form.pinyin}
          />

          <label htmlFor="word-meaning">
            Nghĩa tiếng Việt <span>*</span>
          </label>
          <input
            id="word-meaning"
            maxLength={1000}
            onChange={(event) => setForm((value) => ({ ...value, meaningVi: event.target.value }))}
            placeholder="Ví dụ: học tập; nghiên cứu"
            required
            value={form.meaningVi}
          />

          <label htmlFor="word-part-of-speech">Loại từ</label>
          <input
            id="word-part-of-speech"
            maxLength={50}
            onChange={(event) =>
              setForm((value) => ({ ...value, partOfSpeech: event.target.value }))
            }
            placeholder="Ví dụ: động từ"
            value={form.partOfSpeech ?? ''}
          />

          <label htmlFor="word-example">Câu ví dụ</label>
          <textarea
            id="word-example"
            maxLength={2000}
            onChange={(event) => setForm((value) => ({ ...value, example: event.target.value }))}
            placeholder="Ví dụ: 我每天学习中文。"
            rows={2}
            value={form.example ?? ''}
          />

          <label htmlFor="word-note">Ghi chú</label>
          <textarea
            id="word-note"
            maxLength={5000}
            onChange={(event) => setForm((value) => ({ ...value, note: event.target.value }))}
            placeholder="Ghi chú riêng về từ này..."
            rows={2}
            value={form.note ?? ''}
          />

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button
              className="button button-secondary"
              disabled={isSaving}
              onClick={onClose}
              type="button"
            >
              Hủy
            </button>
            <button className="button button-primary" disabled={isSaving} type="submit">
              {isSaving ? 'Đang lưu...' : initialWord ? 'Lưu thay đổi' : 'Thêm từ'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
