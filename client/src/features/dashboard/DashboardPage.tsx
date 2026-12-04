import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router';
import { ApiError, type User } from '../../api/auth.ts';
import { getDashboardMetrics } from '../../api/dashboard.ts';
import type { DashboardMetrics } from '../../api/dashboard.ts';

function formatNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value);
}

function formatPercentage(value: number | null): string {
  return value === null
    ? '—'
    : `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(value)}%`;
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'Không thể tải dữ liệu tổng quan. Vui lòng thử lại.';
}

function formatDateLabel(value: string): string {
  const [, month, day] = value.split('-');
  return `${day}/${month}`;
}

function MetricCard({
  label,
  value,
  description,
  href,
  className = '',
}: {
  label: string;
  value: string;
  description: string;
  href?: string;
  className?: string;
}) {
  const content = (
    <>
      <span className="dashboard-metric-label">{label}</span>
      <strong className="dashboard-metric-value">{value}</strong>
      <span className="dashboard-metric-description">{description}</span>
    </>
  );

  return href ? (
    <Link className={`dashboard-metric-card ${className}`} to={href}>
      {content}
    </Link>
  ) : (
    <article className={`dashboard-metric-card ${className}`}>{content}</article>
  );
}

function AccuracyCard({
  title,
  accuracy,
}: {
  title: string;
  accuracy: DashboardMetrics['lifetimeAccuracy'];
}) {
  const description =
    accuracy.total === 0
      ? 'Chưa có câu trả lời'
      : `${formatNumber(accuracy.correct)} / ${formatNumber(accuracy.total)} câu đúng`;

  return (
    <article className="dashboard-accuracy-card">
      <span className="dashboard-metric-label">{title}</span>
      <strong className="dashboard-accuracy-value">{formatPercentage(accuracy.percentage)}</strong>
      <span className="dashboard-metric-description">{description}</span>
    </article>
  );
}

function ProgressChart({ metrics }: { metrics: DashboardMetrics }) {
  const hasActivity = metrics.dailyProgress.some((day) => day.answered > 0);

  return (
    <section className="dashboard-panel dashboard-chart-panel">
      <div className="dashboard-panel-heading">
        <div>
          <p className="eyebrow">LUYỆN TẬP</p>
          <h2>Tiến độ 30 ngày</h2>
        </div>
        <span className="dashboard-chart-note">Số câu trả lời và số câu đúng theo ngày</span>
      </div>
      {hasActivity ? (
        <div className="dashboard-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              accessibilityLayer
              data={metrics.dailyProgress}
              margin={{ top: 12, right: 12, left: -18, bottom: 4 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                axisLine={false}
                dataKey="date"
                interval={4}
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
                tickFormatter={formatDateLabel}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'var(--surface-soft)' }}
                labelFormatter={(value) => formatDateLabel(String(value))}
              />
              <Legend wrapperStyle={{ color: 'var(--muted)', fontSize: 12 }} />
              <Bar
                dataKey="answered"
                fill="var(--primary)"
                name="Số câu trả lời"
                radius={[4, 4, 0, 0]}
              />
              <Bar dataKey="correct" fill="#35a876" name="Số câu đúng" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="dashboard-chart-empty">
          <span className="empty-icon" aria-hidden="true">
            ✦
          </span>
          <p>Chưa có câu trả lời trong 30 ngày gần nhất.</p>
          <Link className="text-link" to="/practice">
            Bắt đầu luyện tập
          </Link>
        </div>
      )}
    </section>
  );
}

export function DashboardPage({ user }: { user: User }) {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');

    void getDashboardMetrics()
      .then((result) => {
        if (active) {
          setMetrics(result);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(errorMessage(loadError));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <div className="page-content">
      <header className="page-header dashboard-header">
        <div>
          <p className="eyebrow">TỔNG QUAN</p>
          <h1>Xin chào, {user.username}</h1>
          <p className="muted">Theo dõi tiến độ và duy trì nhịp học tiếng Trung của bạn.</p>
        </div>
        <div className="dashboard-header-actions">
          <Link className="button button-secondary" to="/dictionary">
            Thêm từ mới
          </Link>
          <Link className="button button-primary" to="/practice">
            Bắt đầu luyện
          </Link>
        </div>
      </header>

      {isLoading ? (
        <section className="dashboard-state" aria-live="polite">
          <div className="loading-indicator" aria-hidden="true" />
          <p>Đang tải tiến độ học tập...</p>
        </section>
      ) : error ? (
        <section className="dashboard-state dashboard-state-error" role="alert">
          <h2>Chưa thể tải tổng quan</h2>
          <p>{error}</p>
          <button
            className="button button-primary"
            onClick={() => setReloadKey((key) => key + 1)}
            type="button"
          >
            Thử lại
          </button>
        </section>
      ) : metrics ? (
        <>
          <section className="dashboard-metrics-grid" aria-label="Thống kê từ vựng">
            <MetricCard
              label="Tổng số từ"
              value={formatNumber(metrics.totalWords)}
              description="Từ đang lưu trong từ điển"
            />
            <MetricCard
              className="dashboard-metric-due"
              description="Sẵn sàng cho lượt ôn tiếp theo"
              href="/dictionary?due=true"
              label="Từ đến hạn"
              value={formatNumber(metrics.dueWords)}
            />
            <MetricCard
              label="Đã nhớ"
              value={formatNumber(metrics.rememberedWords)}
              description="Cấp 4 trở lên, lần gần nhất đúng"
            />
            <MetricCard
              label="Ngày học liên tiếp"
              value={formatNumber(metrics.studyStreakDays)}
              description="Tính theo ngày địa phương của tài khoản"
            />
          </section>

          <section className="dashboard-accuracy-grid" aria-label="Độ chính xác">
            <AccuracyCard title="Độ chính xác toàn thời gian" accuracy={metrics.lifetimeAccuracy} />
            <AccuracyCard
              title="Độ chính xác 7 ngày gần nhất"
              accuracy={metrics.last7DaysAccuracy}
            />
          </section>

          {metrics.totalWords === 0 && (
            <section className="dashboard-empty-words">
              <div>
                <p className="eyebrow">BẮT ĐẦU TỪ NHỮNG ĐIỀU NHỎ</p>
                <h2>Mỗi từ mới là một bước gần hơn.</h2>
                <p>Thêm từ vựng đầu tiên để bắt đầu xây dựng thói quen ôn tập.</p>
              </div>
              <Link className="button button-primary" to="/dictionary">
                Mở từ điển
              </Link>
            </section>
          )}

          <ProgressChart metrics={metrics} />
        </>
      ) : null}
    </div>
  );
}
