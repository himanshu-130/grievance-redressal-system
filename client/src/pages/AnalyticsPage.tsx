import { api } from '../api';
import { BarList, TrendChart } from '../components/charts';
import { ErrorState, PageHeader, Skeleton } from '../components/ui';
import { useLoad, useTitle } from '../hooks';

export default function AnalyticsPage() {
  useTitle('Analytics');
  const { data, error, reload } = useLoad(api.analytics, 'analytics');
  return (
    <>
      <PageHeader title="Analytics" subtitle="Where complaints come from and how quickly they are cleared." />
      {error ? (
        <div className="card"><ErrorState message={error} onRetry={reload} /></div>
      ) : !data ? (
        <div className="card"><Skeleton rows={6} /></div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="lg:col-span-2"><TrendChart data={data.trend} /></div>
          <BarList title="By category" data={data.byCategory} />
          <BarList title="By department" data={data.byDepartment} />
          <BarList title="By status" data={data.byStatus} />
        </div>
      )}
    </>
  );
}
