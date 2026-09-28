import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Layout from '../../app/(main)/layout';
import { usePathname } from './navigation';
import { session } from './auth';
import Clients from '../../app/(main)/clients/page';
import CreateClient from '../../app/(main)/clients/create/page';
import EditClient from '../../app/(main)/clients/[id]/page';
import Receivable from '../../app/_components/receivable/ReceivableForm';
import Employee from '../../app/(main)/employees/create/page';
import WorkOrder from '../../app/(main)/work-orders/create/page';
import Tender from '../../app/(main)/tenders/create/page';
import FundRequest from '../../app/(main)/fund-request/create/page';
import Organization from '../../app/(main)/organizations/create/page';
import Payment from '../../app/(main)/payments/create/page';
const client = { _id: 'sample', client: 'Sample client with a longer department name', clientId: 'SAMPLE001', state: 'TELANGANA', phone: '9000000000', emailId: 'sample@example.com', website: 'https://example.com', gstNo: '' };
window.fetch = async url => {
const path = String(url);
let data = { data: [] };
if (path.includes('/country-info')) data = [];
else if (path.includes('/user/current')) data = { data: session.user };
else if (path.includes('/client/sample')) data = client;
else if (path.includes('/api/client?')) data = { data: Array.from({ length: 10 }, (_, i) => ({...client, _id: String(i)})), totalPages: 5, total: 50 };
else if (path.includes('/system-list')) data = { data: [] };
return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
};
const query = new QueryClient();
function App() {
const path = usePathname();
const pages = { '/clients': <Clients />, '/clients/create': <CreateClient />, '/clients/sample': <EditClient />, '/receivables/create': <Receivable />, '/employees/create': <Employee />, '/work-orders/create': <WorkOrder />, '/tenders/create': <Tender />, '/fund-request/create': <FundRequest />, '/organizations/create': <Organization />, '/payments/create': <Payment /> };
return <QueryClientProvider client={query}><Layout><div key={path}>{pages[path] || <Clients />}</div></Layout></QueryClientProvider>;
}
createRoot(document.getElementById('root')).render(<App />);
