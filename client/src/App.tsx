import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useNavigate,
} from 'react-router';
import { ApiError, getCurrentUser, login, logout, register } from './api/auth.ts';
import type { User } from './api/auth.ts';

type Theme = 'light' | 'dark';
type AuthMode = 'login' | 'register';
type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

function getSavedTheme(): Theme {
  if (typeof window === 'undefined') {
    return 'light';
  }

  return window.localStorage.getItem('brainchina-theme') === 'dark' ? 'dark' : 'light';
}

export default function App() {
  return (
    <BrowserRouter>
      <Application />
    </BrowserRouter>
  );
}

function Application() {
  const [user, setUser] = useState<User | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [authError, setAuthError] = useState('');
  const [theme, setTheme] = useState<Theme>(getSavedTheme);

  async function refreshUser() {
    setAuthStatus('loading');
    setAuthError('');

    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      setAuthStatus(currentUser ? 'authenticated' : 'unauthenticated');
    } catch {
      setAuthError('Không thể kết nối máy chủ. Hãy kiểm tra máy chủ và thử lại.');
      setAuthStatus('error');
    }
  }

  useEffect(() => {
    void refreshUser();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('brainchina-theme', theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((currentTheme) => (currentTheme === 'light' ? 'dark' : 'light'));
  }

  if (authStatus === 'loading') {
    return <LoadingPage />;
  }

  if (authStatus === 'error') {
    return <ErrorPage message={authError} onRetry={() => void refreshUser()} />;
  }

  return user ? (
    <Routes>
      <Route
        element={
          <ApplicationLayout
            user={user}
            theme={theme}
            onThemeToggle={toggleTheme}
            onLogout={() => {
              setUser(null);
              setAuthStatus('unauthenticated');
            }}
          />
        }
      >
        <Route index element={<DashboardPage user={user} />} />
        <Route path="dictionary" element={<DictionaryPage />} />
        <Route path="practice" element={<PracticePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  ) : (
    <Routes>
      <Route path="/register" element={<AuthPage mode="register" onAuthenticated={setUser} />} />
      <Route path="*" element={<AuthPage mode="login" onAuthenticated={setUser} />} />
    </Routes>
  );
}

function LoadingPage() {
  return (
    <main className="centered-page" aria-live="polite">
      <div className="loading-indicator" aria-hidden="true" />
      <p>Đang tải thông tin tài khoản...</p>
    </main>
  );
}

function ErrorPage({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <main className="centered-page">
      <section className="message-card" role="alert">
        <h1>Chưa thể kết nối</h1>
        <p>{message}</p>
        <button className="button button-primary" onClick={onRetry} type="button">
          Thử lại
        </button>
      </section>
    </main>
  );
}

export function AuthPage({
  mode,
  onAuthenticated,
}: {
  mode: AuthMode;
  onAuthenticated: (user: User) => void;
}) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegister = mode === 'register';

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const user = isRegister
        ? await register(username, password)
        : await login(username, password);
      onAuthenticated(user);
      navigate('/', { replace: true });
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : 'Không thể kết nối máy chủ. Vui lòng thử lại.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand brand-auth" to="/" aria-label="BrainChina">
          <span className="brand-mark">中</span>
          <span>BrainChina</span>
        </Link>
        <p className="eyebrow">{isRegister ? 'BẮT ĐẦU HÀNH TRÌNH' : 'CHÀO MỪNG TRỞ LẠI'}</p>
        <h1>{isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
        <p className="muted">
          {isRegister
            ? 'Tạo không gian riêng để lưu từ vựng và theo dõi việc học.'
            : 'Đăng nhập để tiếp tục học từ vựng tiếng Trung.'}
        </p>

        <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
          <label htmlFor="username">Tên đăng nhập</label>
          <input
            autoComplete="username"
            id="username"
            maxLength={30}
            minLength={3}
            onChange={(event) => setUsername(event.target.value)}
            pattern="[A-Za-z0-9_]+"
            required
            value={username}
          />
          <span className="field-hint">3–30 ký tự: chữ cái, chữ số hoặc dấu gạch dưới.</span>

          <label htmlFor="password">Mật khẩu</label>
          <input
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            id="password"
            maxLength={72}
            minLength={8}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
          {isRegister && <span className="field-hint">Ít nhất 8 ký tự.</span>}

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button className="button button-primary auth-submit" disabled={isSubmitting}>
            {isSubmitting ? 'Đang xử lý...' : isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
          <Link to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Đăng nhập' : 'Tạo tài khoản'}
          </Link>
        </p>
      </section>
    </main>
  );
}

function ApplicationLayout({
  user,
  theme,
  onThemeToggle,
  onLogout,
}: {
  user: User;
  theme: Theme;
  onThemeToggle: () => void;
  onLogout: () => void;
}) {
  const [error, setError] = useState('');

  async function handleLogout() {
    setError('');

    try {
      await logout();
      onLogout();
    } catch {
      setError('Không thể đăng xuất do lỗi kết nối. Vui lòng thử lại.');
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to="/" aria-label="BrainChina - Trang chủ">
          <span className="brand-mark">中</span>
          <span>BrainChina</span>
        </Link>

        <p className="nav-section-label">KHÔNG GIAN HỌC</p>
        <nav className="main-nav" aria-label="Điều hướng chính">
          <NavLink className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} end to="/">
            <span aria-hidden="true">⌂</span>
            Tổng quan
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            to="/dictionary"
          >
            <span aria-hidden="true">文</span>
            Từ điển
          </NavLink>
          <NavLink
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            to="/practice"
          >
            <span aria-hidden="true">✦</span>
            Luyện tập
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="account-summary">
            <span className="avatar" aria-hidden="true">
              {user.username.slice(0, 1).toUpperCase()}
            </span>
            <span className="account-name">{user.username}</span>
          </div>
          <button className="sidebar-action" onClick={onThemeToggle} type="button">
            <span aria-hidden="true">{theme === 'light' ? '☾' : '☀'}</span>
            Giao diện {theme === 'light' ? 'tối' : 'sáng'}
          </button>
          <button className="sidebar-action" onClick={() => void handleLogout()} type="button">
            <span aria-hidden="true">↪</span>
            Đăng xuất
          </button>
          {error && (
            <p className="form-error sidebar-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

function DashboardPage({ user }: { user: User }) {
  return (
    <div className="page-content">
      <header className="page-header">
        <div>
          <p className="eyebrow">TỔNG QUAN</p>
          <h1>Xin chào, {user.username}</h1>
          <p className="muted">Sẵn sàng cho một chút tiến bộ hôm nay?</p>
        </div>
      </header>

      <section className="welcome-panel">
        <div className="welcome-copy">
          <span className="welcome-tag">BẮT ĐẦU TỪ NHỮNG ĐIỀU NHỎ</span>
          <h2>Mỗi từ mới là một bước gần hơn.</h2>
          <p>
            Thêm những từ tiếng Trung bạn đang học vào từ điển. Sau đó, luyện tập và theo dõi tiến
            độ của mình ngay tại đây.
          </p>
          <Link className="button button-primary" to="/dictionary">
            Mở từ điển <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="welcome-character" aria-hidden="true">
          学
        </div>
      </section>

      <section className="empty-overview">
        <div className="section-heading">
          <div>
            <p className="eyebrow">TIẾN ĐỘ CỦA BẠN</p>
            <h2>Hành trình bắt đầu từ đây</h2>
          </div>
        </div>
        <p className="muted">
          Các chỉ số học tập và biểu đồ sẽ xuất hiện khi bạn bắt đầu lưu từ và luyện tập.
        </p>
      </section>
    </div>
  );
}

function DictionaryPage() {
  return (
    <div className="page-content">
      <header className="page-header">
        <div>
          <p className="eyebrow">KHO TỪ VỰNG</p>
          <h1>Từ điển của tôi</h1>
          <p className="muted">Lưu lại từ mới để ôn tập bất cứ khi nào.</p>
        </div>
      </header>
      <section className="empty-state">
        <span className="empty-icon" aria-hidden="true">
          文
        </span>
        <h2>Từ điển đang trống</h2>
        <p>Chức năng thêm và quản lý từ sẽ được xây dựng ở giai đoạn tiếp theo.</p>
      </section>
    </div>
  );
}

function PracticePage() {
  return (
    <div className="page-content">
      <header className="page-header">
        <div>
          <p className="eyebrow">ÔN TẬP</p>
          <h1>Luyện tập</h1>
          <p className="muted">Củng cố từ vựng qua những lượt luyện ngắn.</p>
        </div>
      </header>
      <section className="empty-state">
        <span className="empty-icon" aria-hidden="true">
          ✦
        </span>
        <h2>Sẵn sàng khi bạn có từ vựng</h2>
        <p>Các chế độ luyện tập sẽ được xây dựng sau khi hoàn thành từ điển.</p>
        <Link className="text-link" to="/dictionary">
          Đi tới từ điển
        </Link>
      </section>
    </div>
  );
}
