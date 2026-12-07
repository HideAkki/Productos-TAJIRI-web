import type {Metadata} from 'next';
import Dashboard from '@/components/analytics/Dashboard';
import './admin.css';
export const metadata:Metadata={title:'Estadísticas | PRODUCTOS TAJIRI®',robots:{index:false,follow:false}};
export default function Page(){return <Dashboard/>;}
