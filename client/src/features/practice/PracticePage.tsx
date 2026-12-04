import { useEffect, useState } from 'react';
import { ApiError } from '../../api/auth.ts';
import {
  getPracticeAvailability,
  previewTypedAnswer,
  startPractice,
  submitPracticeAnswer,
} from '../../api/practice.ts';
import type {
  PracticeAnswerResponse,
  PracticeAvailability,
  PracticeChoice,
  PracticeConfig,
  PracticeSession,
  PracticeSuggestion,
} from '../../api/practice.ts';

const initialConfig: PracticeConfig = {
  direction: 'zh_vi',
  mode: 'choice',
  source: 'due',
  requestedCount: 5,
};

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function suggestionLabel(suggestion: PracticeSuggestion | null): string {
  switch (suggestion) {
    case 'hanzi':
      return 'Khớp chữ Hán chính xác.';
    case 'pinyin':
      return 'Khớp pinyin và thanh điệu.';
    case 'pinyin_tone_unchecked':
      return 'Khớp phần âm, chưa kiểm tra thanh điệu.';
    case 'tone_mismatch':
      return 'Phần âm khớp nhưng thanh điệu chưa đúng.';
    case 'incorrect':
      return 'Gợi ý chưa khớp; bạn vẫn tự quyết định đúng hoặc sai.';
    case 'not_checked':
      return 'Không tự chấm nghĩa tiếng Việt.';
    default:
      return '';
  }
}

export function PracticePage() {
  const [config, setConfig] = useState(initialConfig);
  const [availability, setAvailability] = useState<PracticeAvailability | null>(null);
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [feedback, setFeedback] = useState<PracticeAnswerResponse['answered'] | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<PracticeChoice | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [preview, setPreview] = useState<{
    expectedAnswer: string;
    suggestion: PracticeSuggestion;
  } | null>(null);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void getPracticeAvailability()
      .then((result) => {
        if (active) {
          setAvailability(result);
        }
      })
      .catch((availabilityError: unknown) => {
        if (active) {
          setError(errorMessage(availabilityError, 'Không thể tải dữ liệu luyện tập.'));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingAvailability(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleStart(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const started = await startPractice(config);
      setSession(started);
      setFeedback(null);
      setTypedAnswer('');
      setPreview(null);
      setSelectedChoice(null);
    } catch (startError) {
      setError(errorMessage(startError, 'Không thể bắt đầu lượt luyện. Vui lòng thử lại.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleChoice(choice: PracticeChoice) {
    if (!session) {
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const response = await submitPracticeAnswer(session.id, {
        kind: 'choice',
        choiceWordId: choice.id,
      });
      setSession(response.session);
      setFeedback(response.answered);
      setSelectedChoice(choice);
      setTypedAnswer('');
      setPreview(null);
    } catch (answerError) {
      setError(errorMessage(answerError, 'Không thể lưu câu trả lời. Vui lòng thử lại.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRevealAnswer() {
    if (!session) {
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      setPreview(await previewTypedAnswer(session.id, typedAnswer));
    } catch (previewError) {
      setError(errorMessage(previewError, 'Không thể hiển thị đáp án. Vui lòng thử lại.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSelfMark(isCorrect: boolean) {
    if (!session) {
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const response = await submitPracticeAnswer(session.id, {
        kind: 'typed',
        isCorrect,
        userAnswer: typedAnswer.trim() || null,
      });
      setSession(response.session);
      setFeedback(response.answered);
    } catch (answerError) {
      setError(errorMessage(answerError, 'Không thể lưu câu trả lời. Vui lòng thử lại.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  function continueSession() {
    setFeedback(null);
    setSelectedChoice(null);
    setTypedAnswer('');
    setPreview(null);
    setError('');
  }

  function leaveSession() {
    setSession(null);
    setFeedback(null);
    setSelectedChoice(null);
    setTypedAnswer('');
    setPreview(null);
    setError('');
  }

  const currentQuestion = session?.currentQuestion ?? null;

  return (
    <div className="page-content">
      <header className="page-header">
        <div>
          <p className="eyebrow">ÔN TẬP</p>
          <h1>Luyện tập</h1>
          <p className="muted">Củng cố từ vựng qua những lượt luyện ngắn.</p>
        </div>
      </header>

      {error && (
        <div className="practice-error" role="alert">
          {error}
        </div>
      )}

      {!session ? (
        <section className="practice-setup">
          <div className="practice-setup-heading">
            <div>
              <p className="eyebrow">TÙY CHỌN LƯỢT LUYỆN</p>
              <h2>Chọn cách ôn tập</h2>
            </div>
            {isLoadingAvailability ? (
              <span className="muted">Đang tải kho từ...</span>
            ) : availability ? (
              <span className="practice-availability">
                {availability.total} từ · {availability.due} đến hạn
              </span>
            ) : null}
          </div>

          <form className="practice-config" onSubmit={(event) => void handleStart(event)}>
            <label>
              Chiều luyện
              <select
                onChange={(event) =>
                  setConfig((current) => ({
                    ...current,
                    direction: event.target.value as PracticeConfig['direction'],
                  }))
                }
                value={config.direction}
              >
                <option value="zh_vi">Trung → Việt</option>
                <option value="vi_zh">Việt → Trung</option>
              </select>
            </label>
            <label>
              Hình thức
              <select
                onChange={(event) =>
                  setConfig((current) => ({
                    ...current,
                    mode: event.target.value as PracticeConfig['mode'],
                  }))
                }
                value={config.mode}
              >
                <option value="choice">Trắc nghiệm</option>
                <option value="typed">Tự nhập</option>
              </select>
            </label>
            <label>
              Số câu
              <select
                onChange={(event) =>
                  setConfig((current) => ({
                    ...current,
                    requestedCount: Number(event.target.value) as PracticeConfig['requestedCount'],
                  }))
                }
                value={config.requestedCount}
              >
                {[5, 10, 15, 20].map((count) => (
                  <option key={count} value={count}>
                    {count} câu
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nguồn từ
              <select
                onChange={(event) =>
                  setConfig((current) => ({
                    ...current,
                    source: event.target.value as PracticeConfig['source'],
                  }))
                }
                value={config.source}
              >
                <option value="due">Ưu tiên đến hạn</option>
                <option value="random">Ngẫu nhiên toàn bộ</option>
              </select>
            </label>

            <p className="practice-config-hint">
              {config.mode === 'choice'
                ? 'Trắc nghiệm cần ít nhất 4 từ trong từ điển.'
                : 'Tự nhập cần ít nhất 1 từ. Bạn sẽ tự quyết định câu trả lời đúng hay sai.'}
            </p>
            <button
              className="button button-primary"
              disabled={
                isSubmitting ||
                isLoadingAvailability ||
                (availability !== null &&
                  (config.mode === 'choice' ? availability.total < 4 : availability.total < 1))
              }
              type="submit"
            >
              {isSubmitting ? 'Đang tạo lượt...' : 'Bắt đầu luyện'}
            </button>
          </form>

          {!isLoadingAvailability && availability?.total === 0 && (
            <p className="practice-empty-hint">Hãy thêm từ vào từ điển trước khi bắt đầu luyện.</p>
          )}
        </section>
      ) : session.finishedAt ? (
        <PracticeResults session={session} onBack={leaveSession} />
      ) : feedback ? (
        <section
          className={`practice-feedback${feedback.isCorrect ? ' is-correct' : ' is-incorrect'}`}
        >
          <span className="practice-feedback-icon" aria-hidden="true">
            {feedback.isCorrect ? '✓' : '×'}
          </span>
          <p className="eyebrow">CÂU {feedback.position + 1}</p>
          <h2>{feedback.isCorrect ? 'Chính xác!' : 'Đã lưu câu trả lời'}</h2>
          {session.mode === 'choice' && selectedChoice && (
            <p>
              Bạn chọn:{' '}
              {session.direction === 'zh_vi' ? selectedChoice.meaningVi : selectedChoice.hanzi}
            </p>
          )}
          {session.mode === 'typed' && feedback.suggestion && (
            <p className="practice-suggestion">{suggestionLabel(feedback.suggestion)}</p>
          )}
          <p className="practice-expected">
            Đáp án: <strong>{feedback.expectedAnswer}</strong>
          </p>
          <button className="button button-primary" onClick={continueSession} type="button">
            Câu tiếp theo <span aria-hidden="true">→</span>
          </button>
        </section>
      ) : currentQuestion ? (
        <section className="practice-question-card">
          <div className="practice-progress">
            <span>
              Câu {currentQuestion.position + 1} / {session.questionCount}
            </span>
            <button className="text-button" onClick={leaveSession} type="button">
              Thoát lượt luyện
            </button>
          </div>
          {session.shortfall !== undefined && currentQuestion.position === 0 && (
            <p className="practice-shortfall" role="status">
              Kho từ hiện có {session.questionCount} từ, ít hơn {session.shortfall} câu so với yêu
              cầu. Lượt này sẽ dùng số từ hiện có, không lặp từ.
            </p>
          )}
          <div className="practice-prompt">
            <p className="eyebrow">
              {session.direction === 'zh_vi' ? 'DỊCH NGHĨA' : 'DỊCH SANG TIẾNG TRUNG'}
            </p>
            {'hanzi' in currentQuestion.prompt ? (
              <>
                <h2 lang="zh">{currentQuestion.prompt.hanzi}</h2>
                <p className="practice-pinyin">{currentQuestion.prompt.pinyin}</p>
              </>
            ) : (
              <h2>{currentQuestion.prompt.meaningVi}</h2>
            )}
          </div>

          {session.mode === 'choice' ? (
            <div className="practice-choice-list">
              {(currentQuestion.choices ?? []).map((choice, index) => (
                <button
                  className="practice-choice"
                  disabled={isSubmitting}
                  key={choice.id}
                  onClick={() => void handleChoice(choice)}
                  type="button"
                >
                  <span className="practice-choice-key">{String.fromCharCode(65 + index)}</span>
                  {session.direction === 'zh_vi' ? (
                    <span>{choice.meaningVi}</span>
                  ) : (
                    <span className="practice-choice-chinese">
                      <span lang="zh">{choice.hanzi}</span>
                      <small>{choice.pinyin}</small>
                    </span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="practice-typed-answer">
              <label htmlFor="practice-answer">
                {session.direction === 'zh_vi'
                  ? 'Nghĩa tiếng Việt của bạn'
                  : 'Chữ Hán hoặc pinyin của bạn'}
              </label>
              <input
                autoComplete="off"
                id="practice-answer"
                lang={session.direction === 'vi_zh' ? 'zh' : undefined}
                onChange={(event) => {
                  setTypedAnswer(event.target.value);
                  setPreview(null);
                }}
                placeholder={
                  session.direction === 'zh_vi' ? 'Nhập câu trả lời...' : 'Ví dụ: 学习 hoặc xuéxí'
                }
                value={typedAnswer}
              />
              {!preview ? (
                <button
                  className="button button-primary"
                  disabled={isSubmitting}
                  onClick={() => void handleRevealAnswer()}
                  type="button"
                >
                  {isSubmitting ? 'Đang kiểm tra...' : 'Hiện đáp án'}
                </button>
              ) : (
                <div className="practice-self-mark">
                  <div className="practice-revealed-answer">
                    <span>Đáp án</span>
                    <strong lang={session.direction === 'vi_zh' ? 'zh' : undefined}>
                      {preview.expectedAnswer}
                    </strong>
                    {session.direction === 'vi_zh' && currentQuestion.pinyin && (
                      <small>{currentQuestion.pinyin}</small>
                    )}
                    <p>{suggestionLabel(preview.suggestion)}</p>
                  </div>
                  <p>Bạn tự đánh giá câu trả lời của mình:</p>
                  <div>
                    <button
                      className="button button-correct"
                      disabled={isSubmitting}
                      onClick={() => void handleSelfMark(true)}
                      type="button"
                    >
                      Tôi trả lời đúng
                    </button>
                    <button
                      className="button button-incorrect"
                      disabled={isSubmitting}
                      onClick={() => void handleSelfMark(false)}
                      type="button"
                    >
                      Tôi trả lời sai
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        <section className="practice-feedback">
          <h2>Không còn câu hỏi</h2>
          <p>Lượt luyện đã được lưu.</p>
          <button className="button button-primary" onClick={leaveSession} type="button">
            Quay lại thiết lập
          </button>
        </section>
      )}
    </div>
  );
}

function PracticeResults({ session, onBack }: { session: PracticeSession; onBack: () => void }) {
  return (
    <section className="practice-results">
      <div className="practice-result-summary">
        <span className="practice-result-mark" aria-hidden="true">
          ✓
        </span>
        <p className="eyebrow">HOÀN THÀNH LƯỢT LUYỆN</p>
        <h2>
          {session.correctCount ?? 0} / {session.questionCount} câu đúng
        </h2>
        {session.shortfall !== undefined && (
          <p className="muted">
            Lượt này có {session.questionCount} câu do kho từ chưa đủ số lượng đã chọn.
          </p>
        )}
      </div>
      <div className="practice-result-list">
        {(session.results ?? []).map((result) => (
          <article className="practice-result-item" key={result.position}>
            <span
              className={result.isCorrect ? 'result-status correct' : 'result-status incorrect'}
            >
              {result.isCorrect ? '✓' : '×'}
            </span>
            <div>
              <p className="practice-result-prompt">
                {'hanzi' in result.prompt ? (
                  <>
                    <span lang="zh">{result.prompt.hanzi}</span>
                    <small>{result.prompt.pinyin}</small>
                  </>
                ) : (
                  result.prompt.meaningVi
                )}
              </p>
              <p className="practice-result-answer">
                Đáp án: {result.expectedAnswer}
                {!result.isCorrect && result.userAnswer && ` · Bạn chọn: ${result.userAnswer}`}
              </p>
            </div>
          </article>
        ))}
      </div>
      <button className="button button-primary" onClick={onBack} type="button">
        Quay lại thiết lập
      </button>
    </section>
  );
}
