import React from 'react';
import { BillingPage } from './components/BillingPage';
import { CreditPage } from './components/CreditPage';
import { DashboardPage } from './components/DashboardPage';
import { ExpensesPage } from './components/ExpensesPage';
import { Layout } from './components/Layout';
import { OverviewPage } from './components/OverviewPage';
import { POSModals } from './components/POSModals';
import { PurchasePage } from './components/PurchasePage';
import { ReportsPage } from './components/ReportsPage';
import { SalesPage } from './components/SalesPage';
import { StockPage } from './components/StockPage';
import { SystemModals } from './components/SystemModals';
import { POSProvider, usePOS } from './store/usePOSStore';

const WorkspaceView: React.FC = () => {
  const { state } = usePOS();

  const renderTab = () => {
    switch (state.tab) {
      case 'overview':
        return <OverviewPage />;
      case 'home':
        return <DashboardPage />;
      case 'bill':
        return <BillingPage />;
      case 'stock':
        return <StockPage />;
      case 'buy':
        return <PurchasePage />;
      case 'credit':
        return <CreditPage />;
      case 'sales':
        return <SalesPage />;
      case 'exp':
        return <ExpensesPage />;
      case 'rep':
        return <ReportsPage />;
      default:
        return <OverviewPage />;
    }
  };

  return (
    <Layout>
      {renderTab()}
      <POSModals />
      <SystemModals />
    </Layout>
  );
};

export default function App() {
  return (
    <POSProvider>
      <WorkspaceView />
    </POSProvider>
  );
}
