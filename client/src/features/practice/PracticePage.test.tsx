import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PracticePage } from './PracticePage.tsx';

describe('PracticePage', () => {
  it('renders the agreed practice directions, modes, question counts, and sources', () => {
    const markup = renderToStaticMarkup(<PracticePage />);

    expect(markup).toContain('Trung → Việt');
    expect(markup).toContain('Việt → Trung');
    expect(markup).toContain('Trắc nghiệm');
    expect(markup).toContain('Tự nhập');
    expect(markup).toContain('5 câu');
    expect(markup).toContain('10 câu');
    expect(markup).toContain('15 câu');
    expect(markup).toContain('20 câu');
    expect(markup).toContain('Ưu tiên đến hạn');
    expect(markup).toContain('Ngẫu nhiên toàn bộ');
  });
});
