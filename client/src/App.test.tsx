import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AuthPage } from './App.tsx';

describe('AuthPage', () => {
  it('renders the registration form with the agreed input constraints', () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <AuthPage mode="register" onAuthenticated={() => undefined} />
      </MemoryRouter>,
    );

    expect(markup).toContain('Tạo tài khoản');
    expect(markup).toContain('Tên đăng nhập');
    expect(markup).toContain('minLength="3"');
    expect(markup).toContain('maxLength="30"');
    expect(markup).toContain('Mật khẩu');
    expect(markup).toContain('minLength="8"');
    expect(markup).toContain('maxLength="72"');
  });
});
