import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App.tsx';

describe('App', () => {
  it('renders the initial Vietnamese landing page', () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain('Học tiếng Trung từng từ một');
    expect(markup).toContain('đang được khởi tạo');
  });
});
