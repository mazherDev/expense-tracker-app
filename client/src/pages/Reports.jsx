import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { clearSession, getErrorMessage } from '../api';
import Navbar from '../components/Navbar';
import { formatDate, formatPKR } from '../utils/format';

const PERIODS = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
];

// A different color for each category
const PIE_COLORS = [
  '#7c3aed', '#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#ec4899',
  '#14b8a6', '#f97316', '#6366f1', '#84cc16', '#06b6d4', '#a855f7',
];

// 15000 -> "15k", 1500 -> "1.5k" (short numbers for the bar chart axis)
function compactNumber(value) {
  if (value >= 1000000) return `${Number((value / 1000000).toFixed(1))}M`;
  if (value >= 1000) return `${Number((value / 1000).toFixed(1))}k`;
  return String(value);
}

function Reports() {
  const navigate = useNavigate();

  const [period, setPeriod] = useState('monthly');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // If the token expired, send the user back to Login
  const handleApiError = useCallback(
    (err) => {
      if (err.response && err.response.status === 401) {
        clearSession();
        navigate('/login', { replace: true });
        return;
      }
      setError(getErrorMessage(err));
    },
    [navigate]
  );

  // Load the report whenever the selected period changes
  useEffect(() => {
    let ignore = false;

    async function loadReport() {
      setLoading(true);
      setError('');
      try {
        const response = await api.get('/reports', { params: { period } });
        if (!ignore) {
          setReport(response.data);
        }
      } catch (err) {
        if (!ignore) {
          setReport(null);
          handleApiError(err);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadReport();

    // Ignore old responses if the user clicks another button quickly
    return () => {
      ignore = true;
    };
  }, [period, handleApiError]);

  const ready = !loading && !error && report !== null;

  const rangeText = () => {
    if (!ready) return 'Loading...';
    if (report.from === report.to) {
      return formatDate(report.from);
    }
    return `${formatDate(report.from)} to ${formatDate(report.to)}`;
  };

  const pieData = ready
    ? report.categoryWiseExpense.map((item) => ({ name: item.name, value: item.total }))
    : [];

  const hasTrendData = ready
    ? report.monthlyTrend.some((m) => m.income > 0 || m.expense > 0)
    : false;

  return (
    <>
      <Navbar />
      <main className="page-container">
        <h1 className="page-title">Reports</h1>
        <p className="page-subtitle">{rangeText()}</p>

        {/* ---------- Period buttons ---------- */}
        <div className="period-tabs">
          {PERIODS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={period === item.key ? 'period-btn active' : 'period-btn'}
              onClick={() => setPeriod(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {/* ---------- Summary cards ---------- */}
        <div className="summary-grid">
          <div className="summary-card summary-income">
            <div className="summary-label">Total Income</div>
            <div className="summary-value">{ready ? formatPKR(report.totalIncome) : '...'}</div>
          </div>

          <div className="summary-card summary-expense">
            <div className="summary-label">Total Expense</div>
            <div className="summary-value">{ready ? formatPKR(report.totalExpense) : '...'}</div>
          </div>

          <div className="summary-card summary-balance">
            <div className="summary-label">Savings</div>
            <div className="summary-value">{ready ? formatPKR(report.savings) : '...'}</div>
          </div>
        </div>

        {/* ---------- Charts ---------- */}
        {loading && (
          <div className="card">
            <p className="empty-text empty-center">Loading report...</p>
          </div>
        )}

        {ready && report.transactionCount === 0 && (
          <div className="card">
            <p className="empty-text empty-center">No transactions found for this period</p>
          </div>
        )}

        {ready && report.transactionCount > 0 && (
          <div className="grid-2">
            {/* Pie chart: category-wise expense */}
            <div className="card">
              <h2 className="section-title">Expenses by Category</h2>

              {pieData.length === 0 ? (
                <p className="empty-text empty-center">No expenses found for this period</p>
              ) : (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="45%"
                        outerRadius={95}
                      >
                        {pieData.map((item, index) => (
                          <Cell
                            key={item.name}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => {
                          const percent =
                            report.totalExpense > 0
                              ? Math.round((value / report.totalExpense) * 100)
                              : 0;
                          return [`${formatPKR(value)} (${percent}%)`, name];
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 13 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Bar chart: last 6 months income vs expense */}
            <div className="card">
              <h2 className="section-title">Income vs Expense (Last 6 Months)</h2>

              {!hasTrendData ? (
                <p className="empty-text empty-center">No transactions found for this period</p>
              ) : (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.monthlyTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickFormatter={(value) => value.slice(0, 3)}
                        tick={{ fontSize: 12, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={compactNumber}
                        tick={{ fontSize: 12, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        width={48}
                      />
                      <Tooltip
                        formatter={(value, name) => [formatPKR(value), name]}
                        cursor={{ fill: 'rgba(124, 58, 237, 0.06)' }}
                      />
                      <Legend wrapperStyle={{ fontSize: 13 }} />
                      <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="expense" name="Expense" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}

export default Reports;