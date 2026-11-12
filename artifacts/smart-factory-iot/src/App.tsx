import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Activity, AlertTriangle, Archive, Boxes, Check, ChevronDown, ChevronRight, CircleHelp, Copy, Cpu, Download, Factory, FileBarChart2, Gauge, HardDrive, LayoutDashboard, LogOut, Menu, Package, Plus, Radio, Search, Settings2, Shield, Sparkles, Tags, Truck, Users, Warehouse as WarehouseIcon, X, Send, Inbox, Building2, Image as ImageIcon } from 'lucide-react';
import { Link, Redirect, Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { io } from 'socket.io-client';
import {
  setBaseUrl,
  getGetDashboardSummaryQueryKey, getGetDemoSettingsQueryKey, getGetDeviceQueryKey, getGetInsightsQueryKey, getGetStockMovementReportQueryKey,
  getListAlertsQueryKey, getListAuditLogsQueryKey, getListDevicesQueryKey, getListFactoriesQueryKey,
  getListProductsQueryKey, getListRfidTagsQueryKey, getListSensorReadingsQueryKey, getListSuppliersQueryKey,
  getListTransactionsQueryKey, getListUsersQueryKey, getListWarehousesQueryKey,
  useCreateFactory, useCreateProduct, useCreateSupplier, useCreateTransaction, useCreateWarehouse,
  useDeactivateFactory, useDeactivateWarehouse, useGenerateDemoData, useGetCurrentUser,
  useGetDashboardSummary, useGetDemoSettings, useGetDevice, useGetInsights, useGetStockMovementReport,
  useHealthCheck, useIngestSensorData, useListAlerts, useListAuditLogs, useListDevices,
  useListFactories, useListProducts, useListRfidTags, useListSensorReadings, useListSuppliers, useListTransactions,
  useListUsers, useListWarehouses, useRegisterDevice, useRegisterRfidTag, useResolveAlert,
  useUpdateDemoSettings, useUpdateFactory, useUpdateProduct, useUpdateSupplier, useUpdateUserRole, useUpdateWarehouse,
} from '@workspace/api-client-react';
import type { Alert, AppUser, Factory as FactoryRecord, IoTDevice, Product, Supplier, Transaction, Warehouse as WarehouseRecord } from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';

const queryClient = new QueryClient();
const apiBaseUrl = import.meta.env.VITE_API_URL || '';
setBaseUrl(apiBaseUrl);
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const stripBase = (path: string) => basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;

type NavItem = { label: string; path: string; icon: typeof Boxes; group: string };
const nav: NavItem[] = [
  { label: 'Overview', path: '/dashboard', icon: LayoutDashboard, group: 'OPERATIONS' },
  { label: 'Factories', path: '/factories', icon: Factory, group: 'OPERATIONS' },
  { label: 'Warehouses', path: '/warehouses', icon: WarehouseIcon, group: 'OPERATIONS' },
  { label: 'Products', path: '/products', icon: Package, group: 'OPERATIONS' },
  { label: 'Marketplace', path: '/marketplace', icon: Building2, group: 'OPERATIONS' },
  { label: 'Direct Connect', path: '/connections', icon: Send, group: 'OPERATIONS' },
  { label: 'Transactions', path: '/transactions', icon: ArrowDownLeft, group: 'OPERATIONS' },
  { label: 'Suppliers', path: '/suppliers', icon: Truck, group: 'OPERATIONS' },
  { label: 'Alerts', path: '/alerts', icon: AlertTriangle, group: 'OPERATIONS' },
  { label: 'Insights', path: '/insights', icon: Sparkles, group: 'INTELLIGENCE' },
  { label: 'Reports', path: '/reports', icon: FileBarChart2, group: 'INTELLIGENCE' },
  { label: 'Owner dashboard', path: '/owner', icon: Gauge, group: 'ADMINISTRATION' },
  { label: 'Users & roles', path: '/users', icon: Users, group: 'ADMINISTRATION' },
  { label: 'Audit trail', path: '/audit', icon: Shield, group: 'ADMINISTRATION' },
  { label: 'Settings', path: '/settings', icon: Settings2, group: 'ADMINISTRATION' },
];

function itemPathAllowedForRole(path: string, role?: string) {
  if (path === '/owner' || path === '/users' || path === '/audit') return role === 'SUPER_ADMIN';
  return true;
}

function HomePage() { return <Landing />; }

function Landing() {
  return <main className="grain min-h-[100dvh] overflow-hidden bg-[#f5f2e9] text-[#20373b]">
    <header className="relative z-10 mx-auto flex max-w-[1320px] items-center justify-between px-6 py-6 md:px-12">
      <Brand />
      <div className="flex items-center gap-2">
        <Link href="/sign-in" className="rounded-lg px-4 py-2.5 text-sm font-bold hover:bg-[#e9e6dc]">Sign in</Link>
        <Link href="/sign-up" className="rounded-lg bg-[#176d61] px-4 py-2.5 text-sm font-bold text-[#fffdf8] hover:bg-[#12574e]">Start workspace <ArrowRight className="ml-2 inline h-4 w-4" /></Link>
      </div>
    </header>
    <section className="relative mx-auto grid max-w-[1320px] items-center gap-12 px-6 pb-24 pt-14 md:grid-cols-[1.04fr_.96fr] md:px-12 md:pb-32 md:pt-20">
      <div className="relative z-10 enter">
        <p className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#c8d7cd] bg-[#edf2e9] px-3 py-1.5 font-mono text-[10px] font-medium tracking-[.12em] text-[#176d61]"><span className="h-1.5 w-1.5 rounded-full bg-[#176d61]" /> INVENTORY, IN FULL VIEW</p>
        <h1 className="max-w-[700px] text-[clamp(3.5rem,7.6vw,7.2rem)] font-extrabold leading-[.97] tracking-[-.075em]">Know what’s<br /><span className="text-[#176d61]">moving.</span><br />Know what’s next.</h1>
        <p className="mt-7 max-w-[520px] text-lg leading-8 text-[#637274]">One clear picture of stock across every site, with practical inventory insights and a direct line between customers and manufacturers.</p>
        <div className="mt-9 flex flex-wrap items-center gap-4"><Link href="/sign-up" className="rounded-xl bg-[#176d61] px-6 py-4 text-sm font-extrabold text-white shadow-lg shadow-[#176d61]/15 hover:-translate-y-0.5">Create your workspace <ArrowRight className="ml-3 inline h-4 w-4" /></Link><span className="text-sm text-[#778482]">For manufacturers and customers.</span></div>
        <div className="mt-14 flex items-center gap-8 border-t border-[#dcd9ce] pt-6">
          <div><span className="block font-mono text-[10px] tracking-widest text-[#8a928d]">STOCK</span><span className="mt-1 block text-sm font-bold">Inventory, connected</span></div><div className="h-8 w-px bg-[#dcd9ce]" />
          <div><span className="block font-mono text-[10px] tracking-widest text-[#8a928d]">INSIGHTS</span><span className="mt-1 block text-sm font-bold">Evidence-led decisions</span></div><div className="h-8 w-px bg-[#dcd9ce]" />
          <div><span className="block font-mono text-[10px] tracking-widest text-[#8a928d]">DECISIONS</span><span className="mt-1 block text-sm font-bold">Evidence over guesswork</span></div>
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-[560px] enter">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#dfe9dc] blur-3xl" />
        <div className="relative rotate-[1.4deg] rounded-2xl border border-[#d9d7cd] bg-[#fcfaf4] p-3 shadow-[0_30px_90px_-40px_rgba(33,63,64,.34)]">
          <div className="rounded-xl bg-[#20373b] p-5 text-[#f7f4eb]">
            <div className="flex items-center justify-between border-b border-white/10 pb-4"><div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#176d61]"><Boxes className="h-4 w-4" /></span><span className="text-xs font-bold tracking-wide">Operating model</span></div><span className="rounded-full bg-white/[.08] px-2.5 py-1 font-mono text-[9px] tracking-wider text-[#b6c7bf]">ILLUSTRATIVE</span></div>
            <div className="relative mt-5 overflow-hidden rounded-lg border border-white/10 bg-[#273f42] px-4 py-6"><div className="absolute left-[17%] top-1/2 h-px w-[66%] bg-[#72998b]/50"/><div className="relative grid grid-cols-3 gap-2">{[['STOCK','Catalog'],['INSIGHT','Reorder'],['ACTION','Decisions']].map(([label,sub],index)=><div key={label} className="flex flex-col items-center text-center"><span className={`mb-3 flex h-12 w-12 items-center justify-center rounded-xl border ${index===1?'border-[#e0a378]/50 bg-[#c77552]/10 text-[#e8a37c]':'border-[#70b7a0]/40 bg-[#176d61]/20 text-[#8ed0b4]'}`}>{index===0?<Boxes className="h-5 w-5"/>:index===1?<Sparkles className="h-5 w-5"/>:<Activity className="h-5 w-5"/>}</span><span className="relative z-10 rounded bg-[#273f42] px-2 font-mono text-[9px] tracking-[.12em] text-[#c5d1c8]">{label}</span><span className="mt-1 text-[9px] text-[#829891]">{sub}</span></div>)}</div></div>
            <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-lg border border-white/10 bg-white/[.035] p-3"><p className="font-mono text-[8px] tracking-widest text-[#9aa9a5]">PROVENANCE</p><p className="mt-2 text-[11px] font-bold">Stock stays clear</p></div><div className="rounded-lg border border-white/10 bg-white/[.035] p-3"><p className="font-mono text-[8px] tracking-widest text-[#9aa9a5]">CONFIDENCE</p><p className="mt-2 text-[11px] font-bold">Evidence is explicit</p></div></div>
          </div>
        </div>

      </div>
    </section>
    <section className="border-y border-[#dcd9ce] bg-[#ece9df]"><div className="mx-auto grid max-w-[1320px] gap-8 px-6 py-16 md:grid-cols-3 md:px-12 md:py-20">{[
      ['01 / SEE THE WHOLE FLOOR','Stock and facilities in one operating view. Filter by warehouse, follow a movement, and know which records need attention.'],
      ['02 / CONNECT THE SIGNAL','Turn stock levels and movement history into clear, cautious reorder guidance. Recommendations explain the evidence behind them.'],
      ['03 / ACT WITH EVIDENCE','Reorder guidance reflects its confidence. When history is too thin, the platform says so—clearly and without invention.'],
    ].map(([title,copy])=><article key={title} className="max-w-sm"><p className="font-mono text-[10px] tracking-[.15em] text-[#176d61]">{title}</p><p className="mt-4 text-[17px] leading-7 text-[#536568]">{copy}</p></article>)}</div></section>
    <section className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-8 px-6 py-16 md:flex-row md:items-center md:px-12 md:py-20"><div><p className="font-mono text-[10px] tracking-[.16em] text-[#176d61]">BUILT TO FIT YOUR OPERATION</p><h2 className="mt-4 max-w-2xl text-4xl font-extrabold tracking-[-.055em] md:text-5xl">Factory-independent by design.</h2><p className="mt-4 max-w-xl leading-7 text-[#697775]">Manage products, warehouses and stock in one place, then help customers connect directly with your manufacturing team.</p></div><Link href="/sign-up" className="shrink-0 rounded-xl border border-[#bfc9bf] px-6 py-4 text-sm font-extrabold text-[#176d61] hover:bg-[#e8eee5]">Set up your workspace <ArrowRight className="ml-3 inline h-4 w-4" /></Link></section>
    <footer className="border-t border-[#dcd9ce] px-6 py-6 md:px-12"><div className="mx-auto flex max-w-[1320px] flex-col justify-between gap-3 text-xs text-[#7d8883] md:flex-row"><Brand /><span>Operational clarity, from receiving dock to replenishment.</span><span className="mono">INVENTORY | CONNECT | GROW</span></div></footer>
  </main>;
}

function Brand() {
  return <div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#176d61] text-[#f5f2e9]"><ArrowRight className="h-[19px] w-[19px]" /></span><span className="text-[14px] font-extrabold leading-tight tracking-[-.04em]">Invi<span className="text-[#176d61]">Direct</span></span></div>;
}

function PrivateArea() {
  const user = useGetCurrentUser();
  if (user.isLoading) return <AuthPage title="Loading workspace" subtitle="Checking your secure session…"><div className="p-5 text-center text-sm text-[#74807b]">Please wait…</div></AuthPage>;
  if (user.isError || !user.data) return <Redirect to="/sign-in" />;
  if (user.data.role === 'CUSTOMER') return <CustomerPortal />;
  if (user.data.role === 'MANUFACTURER') return <Workspace />;
  return <Workspace />;
}
function CustomerPortal() { return <MarketplacePortal title="Customer workspace" subtitle="Browse manufacturer products and contact the supplier directly." />; }
function ManufacturerPortal() { return <MarketplacePortal title="Manufacturer workspace" subtitle="Manage products, browse the marketplace, and respond to customer enquiries." />; }

function ManufacturerDashboard() {
  const [products, setProducts] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [, setPath] = useLocation();
  async function loadOverview() {
    setLoading(true); setError('');
    try {
      const [productResponse, warehouseResponse, transactionResponse] = await Promise.all([
        fetch(`${apiBaseUrl}/api/products`, { credentials: 'include' }),
        fetch(`${apiBaseUrl}/api/warehouses`, { credentials: 'include' }),
        fetch(`${apiBaseUrl}/api/transactions`, { credentials: 'include' }).catch(() => null),
      ]);
      const productData = await productResponse.json().catch(() => []);
      const warehouseData = await warehouseResponse.json().catch(() => []);
      if (!productResponse.ok) throw new Error(productData?.error || 'Could not load product summary.');
      if (!warehouseResponse.ok) throw new Error(warehouseData?.error || 'Could not load warehouse summary.');
      setProducts(Array.isArray(productData) ? productData : []);
      setWarehouses(Array.isArray(warehouseData) ? warehouseData : []);
      if (transactionResponse?.ok) {
        const transactionData = await transactionResponse.json().catch(() => []);
        setTransactions(Array.isArray(transactionData) ? transactionData : Array.isArray(transactionData?.items) ? transactionData.items : []);
      } else setTransactions([]);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load your overview.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void loadOverview(); }, []);
  const lowStock = products.filter((product) => Number(product.quantity ?? 0) <= Number(product.reorderLevel ?? product.minimumStock ?? 0));
  const totalUnits = products.reduce((sum, product) => sum + Math.max(0, Number(product.quantity) || 0), 0);
  const inventoryValue = products.reduce((sum, product) => sum + Math.max(0, Number(product.quantity) || 0) * Math.max(0, Number(product.sellingPrice) || 0), 0);
  const topProducts = [...products].sort((a, b) => (Number(b.quantity) || 0) - (Number(a.quantity) || 0)).slice(0, 5);
  const maxQuantity = Math.max(1, ...topProducts.map((product) => Number(product.quantity) || 0));
  const filteredProducts = products.filter((product) => `${product.name ?? ''} ${product.sku ?? ''} ${product.category ?? ''}`.toLowerCase().includes(search.toLowerCase())).slice(0, 5);
  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Inventory', path: '/products', icon: Boxes },
    { label: 'Warehouses', path: '/warehouses', icon: WarehouseIcon },
    { label: 'Products', path: '/products', icon: Package },
    { label: 'Direct Connect', path: '/connections', icon: Users },
    { label: 'Inventory Intelligence', path: '/insights', icon: Sparkles },
    { label: 'Reports', path: '/reports', icon: FileBarChart2 },
    { label: 'Settings', path: '/settings', icon: Settings2 },
  ];
  return <main className="min-h-screen bg-[#f4f7fc] text-[#193252]">
    <div className="min-h-screen lg:grid lg:grid-cols-[188px_minmax(0,1fr)]">
      <aside className="flex flex-col bg-[#102a49] text-white lg:min-h-screen">
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-4"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1b9bd7] text-white"><ArrowRight className="h-4 w-4"/></span><span className="text-lg font-extrabold tracking-tight">InviDirect</span></div>
        <nav className="flex gap-1 overflow-x-auto p-2 lg:flex-col lg:overflow-visible lg:py-4" aria-label="Main navigation">
          {navItems.map(({label,path,icon:Icon})=><button key={label} onClick={()=>setPath(path)} className={`flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-left text-xs font-semibold transition-colors ${label==='Dashboard'?'bg-[#1c579c] text-white':'text-[#d3e0f0] hover:bg-white/10'}`}><Icon className="h-4 w-4 shrink-0"/><span>{label}</span>{label==='Inventory Intelligence'&&<span className="rounded bg-blue-500 px-1 py-0.5 text-[8px]">NEW</span>}</button>)}
        </nav>
        <div className="mt-auto hidden border-t border-white/10 p-4 lg:block"><div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#168cc4]"><ArrowRight className="h-4 w-4"/></span><span className="text-sm font-bold">InviDirect</span></div><p className="mt-2 text-[10px] leading-4 text-blue-100/70">Smarter Inventory.<br/>Stronger Supply Chains.</p></div>
      </aside>
      <section className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce6f3] bg-white px-4 py-3 md:px-6">
          <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-md border border-[#d9e4f2] bg-[#f8faff] px-3 py-2 md:max-w-[490px]"><Search className="h-4 w-4 text-[#7d91aa]"/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search products, warehouses, or enquiries..." className="w-full bg-transparent text-xs outline-none placeholder:text-[#8496ad]" aria-label="Search products"/></label>
          <div className="flex items-center gap-3"><span className="hidden text-right sm:block"><span className="block text-[11px] font-bold">Manufacturer workspace</span><span className="block text-[9px] text-[#8292a8]">InviDirect account</span></span><button onClick={async()=>{await fetch(`${apiBaseUrl}/api/auth/logout`,{method:'POST',credentials:'include'}).catch(()=>{});setPath('/');window.location.reload();}} className="rounded-md border border-[#d9e4f2] bg-white px-3 py-2 text-[11px] font-bold hover:bg-slate-50"><LogOut className="mr-1 inline h-3.5 w-3.5"/>Sign out</button></div>
        </header>
        <div className="mx-auto max-w-[1600px] p-4 md:p-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-bold tracking-[.16em] text-[#3478bd]">INVIDIRECT / MANUFACTURER</p><h1 className="mt-1 text-3xl font-extrabold tracking-[-.05em]">Dashboard<span className="text-[#1b9bd7]">.</span></h1><p className="mt-1 text-xs text-[#71839b]">Welcome back. Here's what's happening with your inventory.</p></div><div className="flex items-center gap-3"><div className="hidden text-right sm:block"><span className="block text-[9px] text-[#8292a8]">LAST UPDATED</span><span className="text-[10px] font-semibold">{new Date().toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span></div><button onClick={()=>void loadOverview()} disabled={loading} className="rounded-md border border-[#d7e3f2] bg-white px-3 py-2 text-[10px] font-bold text-[#315d91] hover:bg-[#f6f9ff] disabled:opacity-60"><Activity className="mr-1 inline h-3.5 w-3.5"/>{loading?'Refreshing…':'Refresh overview'}</button></div></div>
          {error&&<div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>}
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {label:'Total Products',value:loading?'—':products.length.toLocaleString(),note:'Items in your catalogue',icon:Package,tint:'bg-blue-50 text-blue-600'},
              {label:'Total Warehouses',value:loading?'—':warehouses.length.toLocaleString(),note:'Storage locations',icon:WarehouseIcon,tint:'bg-violet-50 text-violet-600'},
              {label:'Total Stock Value',value:loading?'—':`₹${inventoryValue.toLocaleString('en-IN',{maximumFractionDigits:0})}`,note:'Quantity × selling price',icon:Boxes,tint:'bg-emerald-50 text-emerald-600'},
              {label:'Low Stock Items',value:loading?'—':lowStock.length.toLocaleString(),note:'At or below reorder level',icon:AlertTriangle,tint:'bg-rose-50 text-rose-600'},
            ].map(({label,value,note,icon:Icon,tint})=><article key={label} className="rounded-md border border-[#e0e9f5] bg-white p-4 shadow-[0_2px_8px_rgba(26,61,108,.025)]"><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold text-[#5d718b]">{label}</span><span className={`flex h-8 w-8 items-center justify-center rounded-full ${tint}`}><Icon className="h-4 w-4"/></span></div><strong className="mt-2 block text-2xl font-extrabold tracking-tight text-[#1a355a]">{value}</strong><span className="mt-1 block text-[9px] text-[#8a9ab0]">{note}</span></article>)}
          </section>
          <div className="mt-3 grid min-w-0 gap-3 2xl:grid-cols-[minmax(0,1.65fr)_minmax(250px,.8fr)]">
            <div className="min-w-0 space-y-3">
              <section className="overflow-hidden rounded-md border border-[#e0e9f5] bg-white shadow-[0_2px_8px_rgba(26,61,108,.025)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8eff8] px-4 py-3"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Sparkles className="h-5 w-5"/></span><div><h2 className="text-xs font-extrabold">Inventory Intelligence <span className="rounded bg-blue-50 px-1 py-0.5 text-[8px] text-blue-600">OVERVIEW</span></h2><p className="mt-0.5 text-[9px] text-[#8192a9]">Inventory levels and practical replenishment signals</p></div></div><button onClick={()=>setPath('/insights')} className="rounded border border-[#d9e5f5] px-2.5 py-1.5 text-[9px] font-bold text-[#2b6fbb]">View insights <ArrowRight className="ml-1 inline h-3 w-3"/></button></div>
                <div className="grid gap-3 p-4 xl:grid-cols-[minmax(190px,.65fr)_minmax(0,1.35fr)]">
                  <div className="rounded-md border border-[#e2eaf5] bg-[#fbfdff] p-3"><p className="text-[8px] font-extrabold tracking-widest text-[#8395ad]">INVENTORY SNAPSHOT</p><div className="mt-3 grid grid-cols-2 gap-3"><div><strong className="block text-xl font-extrabold">{loading?'—':totalUnits.toLocaleString()}</strong><span className="text-[9px] text-[#8393a9]">Units on hand</span></div><div><strong className="block text-xl font-extrabold">{loading?'—':Math.max(0,products.length-lowStock.length)}</strong><span className="text-[9px] text-[#8393a9]">Above reorder level</span></div></div><div className="mt-4 border-t border-[#e7eef7] pt-3"><div className="flex items-center justify-between"><span className="text-[9px] font-semibold text-[#6f829a]">Stock health</span><span className={`rounded-full px-2 py-1 text-[8px] font-bold ${lowStock.length?'bg-amber-50 text-amber-700':'bg-emerald-50 text-emerald-700'}`}>{lowStock.length?'Needs review':'No low-stock items'}</span></div><p className="mt-2 text-[9px] leading-4 text-[#8a9ab0]">Calculated from the quantities and reorder thresholds saved for your products.</p></div></div>
                  <div className="rounded-md border border-[#e2eaf5] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-[11px] font-extrabold">Stock by product</h3><p className="mt-0.5 text-[9px] text-[#8393a9]">Current recorded quantities · top five products</p></div><span className="text-[9px] text-[#8293aa]">{topProducts.length} products</span></div>{topProducts.length?<div className="mt-4 space-y-3">{topProducts.map(product=><div key={product.id}><div className="mb-1 flex items-center justify-between gap-2"><span className="truncate text-[9px] font-semibold text-[#435a77]">{product.name} {product.sku?`(${product.sku})`:''}</span><span className="shrink-0 text-[9px] text-[#637995]">{(Number(product.quantity)||0).toLocaleString()} {product.unit||'units'}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#edf2f9]"><div className="h-full rounded-full bg-gradient-to-r from-[#54a4ff] to-[#2676ef]" style={{width:`${Math.max(1,((Number(product.quantity)||0)/maxQuantity)*100)}%`}}/></div></div>)}</div>:<div className="flex min-h-28 items-center justify-center text-center text-[10px] text-[#8495aa]">{loading?'Loading inventory…':'Add products to see stock distribution here.'}</div>}</div>
                </div>
              </section>
              <div className="grid gap-3 xl:grid-cols-2">
                <section className="overflow-hidden rounded-md border border-[#e0e9f5] bg-white"><div className="flex items-center justify-between border-b border-[#e8eff8] px-4 py-3"><h3 className="text-[11px] font-extrabold">Stock Levels</h3><button onClick={()=>setPath('/products')} className="text-[9px] font-bold text-blue-600">View all <ArrowRight className="ml-1 inline h-3 w-3"/></button></div>{filteredProducts.length?<div className="overflow-x-auto"><table className="w-full min-w-[360px] text-left"><thead className="bg-[#f5f8fd] text-[8px] uppercase tracking-wide text-[#8192a9]"><tr><th className="px-3 py-2">Product</th><th className="px-3 py-2">Current stock</th><th className="px-3 py-2">Status</th></tr></thead><tbody>{filteredProducts.map(product=>{const isLow=Number(product.quantity??0)<=Number(product.reorderLevel??product.minimumStock??0);return <tr key={product.id} className="border-t border-[#edf2f8] text-[9px] text-[#5b6e88]"><td className="px-3 py-2"><b className="block text-[#243a5a]">{product.name}</b><small>{product.sku}</small></td><td className="px-3 py-2">{Number(product.quantity||0).toLocaleString()} {product.unit||''}</td><td className="px-3 py-2"><span className={`rounded-full px-2 py-1 text-[8px] font-bold ${isLow?'bg-rose-50 text-rose-600':'bg-emerald-50 text-emerald-700'}`}>{isLow?'Low':'Healthy'}</span></td></tr>})}</tbody></table></div>:<p className="p-5 text-[10px] text-[#8495aa]">{search?'No products match your search.':'Your products will appear here once added.'}</p>}</section>
                <section className="overflow-hidden rounded-md border border-[#e0e9f5] bg-white"><div className="flex items-center justify-between border-b border-[#e8eff8] px-4 py-3"><h3 className="text-[11px] font-extrabold">Recent Activity</h3><button onClick={()=>setPath('/reports')} className="text-[9px] font-bold text-blue-600">Reports <ArrowRight className="ml-1 inline h-3 w-3"/></button></div>{transactions.length?transactions.slice(0,5).map((transaction,index)=><div key={transaction.id??index} className="flex items-start gap-2.5 border-b border-[#edf2f8] px-3 py-3 last:border-0"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-blue-600"><Activity className="h-3.5 w-3.5"/></span><div className="min-w-0 flex-1"><b className="block truncate text-[9px] text-[#243a5a]">{transaction.productName??transaction.product?.name??transaction.productId??'Inventory movement'}</b><small className="mt-1 block text-[8px] text-[#8393a9]">{transaction.type??'Stock movement'} · {transaction.timestamp?relative(transaction.timestamp):transaction.createdAt?relative(transaction.createdAt):'Recorded activity'}</small></div><strong className="text-[9px] text-[#5d718b]">{transaction.quantity??'—'}</strong></div>):<p className="p-5 text-[10px] text-[#8495aa]">{loading?'Loading activity…':'Recorded stock transactions will appear here.'}</p>}</section>
              </div>
            </div>
            <aside className="min-w-0 space-y-3">
              <section className="overflow-hidden rounded-md border border-[#e0e9f5] bg-white"><div className="flex items-center justify-between border-b border-[#e8eff8] px-4 py-3"><h3 className="text-[11px] font-extrabold">Quick Alerts</h3><button onClick={()=>setPath('/alerts')} className="text-[9px] font-bold text-blue-600">View all <ArrowRight className="ml-1 inline h-3 w-3"/></button></div>{lowStock.length?lowStock.slice(0,5).map(product=><div key={product.id} className="flex items-start gap-2.5 border-b border-[#edf2f8] px-3 py-3 last:border-0"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-amber-600"><AlertTriangle className="h-3.5 w-3.5"/></span><div className="min-w-0 flex-1"><b className="block truncate text-[9px] text-[#243a5a]">Low stock: {product.name}</b><small className="mt-1 block text-[8px] text-[#8393a9]">{Number(product.quantity)||0} {product.unit||'units'} remaining · review reorder level</small></div></div>):<p className="p-5 text-[10px] text-[#8495aa]">{loading?'Checking stock…':'No low-stock products detected.'}</p>}</section>
              <section className="overflow-hidden rounded-md border border-[#e0e9f5] bg-white"><div className="border-b border-[#e8eff8] px-4 py-3"><h3 className="text-[11px] font-extrabold">Top Products by Stock</h3><p className="mt-0.5 text-[9px] text-[#8393a9]">Ranked by current quantity</p></div><div className="space-y-3 p-4">{topProducts.length?topProducts.map(product=><div key={product.id}><div className="mb-1 flex items-center justify-between gap-2"><span className="truncate text-[9px] font-semibold text-[#435a77]">{product.name}</span><span className="shrink-0 text-[9px] text-[#637995]">{Number(product.quantity||0).toLocaleString()}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[#edf2f9]"><div className="h-full rounded-full bg-[#347ff2]" style={{width:`${Math.max(1,((Number(product.quantity)||0)/maxQuantity)*100)}%`}}/></div></div>):<p className="text-[10px] text-[#8495aa]">Products will appear here.</p>}</div></section>
              <section className="rounded-md border border-[#dce9f7] bg-gradient-to-br from-white to-[#f0f7ff] p-4"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Send className="h-4 w-4"/></span><h3 className="text-[11px] font-extrabold">Direct Connect</h3></div><p className="mt-2 text-[10px] leading-4 text-[#71839b]">Keep customer-to-manufacturer enquiries moving from one workspace.</p><button onClick={()=>setPath('/connections')} className="mt-3 rounded-md bg-[#236fc5] px-3 py-2 text-[9px] font-bold text-white hover:bg-[#1c5ca5]">Open customer enquiries <ArrowRight className="ml-1 inline h-3 w-3"/></button></section>
            </aside>
          </div>
          <p className="mt-4 text-[9px] text-[#8a9ab0]">Metrics are calculated from your account's saved product and warehouse records. Inventory value uses quantity × selling price; it is an estimate, not an accounting valuation.</p>
        </div>
      </section>
    </div>
  </main>;
}

function ManufacturerProducts({ factoryId }: { factoryId?: string | null }) {
  const [products, setProducts] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<any>(null);
  const [warehouseBusy, setWarehouseBusy] = useState(false);
  const [warehouseMessage, setWarehouseMessage] = useState('');

  async function load() {
    setLoading(true);
    setMessage('');
    try {
      const [productResponse, warehouseResponse] = await Promise.all([
        fetch(`${apiBaseUrl}/api/products`, { credentials: 'include' }),
        fetch(`${apiBaseUrl}/api/warehouses`, { credentials: 'include' }),
      ]);
      const productData = await productResponse.json().catch(() => []);
      const warehouseData = await warehouseResponse.json().catch(() => []);
      if (!productResponse.ok) throw new Error(productData?.error || 'Could not load your products.');
      if (!warehouseResponse.ok) throw new Error(warehouseData?.error || 'Could not load your warehouses.');
      setProducts(Array.isArray(productData) ? productData : []);
      setWarehouses(Array.isArray(warehouseData) ? warehouseData : []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to load product data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function createWarehouse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!factoryId) {
      setWarehouseMessage('Your account is not linked to a factory. Please contact support before creating a warehouse.');
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('warehouseName') ?? '').trim();
    const location = String(data.get('warehouseLocation') ?? '').trim();
    const capacityValue = String(data.get('warehouseCapacity') ?? '').trim();
    const manager = String(data.get('warehouseManager') ?? '').trim();
    if (!name) { setWarehouseMessage('Enter a warehouse name.'); return; }
    setWarehouseBusy(true);
    setWarehouseMessage('');
    try {
      const response = await fetch(`${apiBaseUrl}/api/warehouses`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ factoryId, name, ...(location ? { location } : {}), ...(capacityValue ? { capacity: Number(capacityValue) } : {}), ...(manager ? { manager } : {}) }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.error || 'Could not create the warehouse.');
      form.reset();
      setWarehouseMessage(`Warehouse “${result.name || name}” created successfully.`);
      await load();
    } catch (error) {
      setWarehouseMessage(error instanceof Error ? error.message : 'Unable to create warehouse.');
    } finally { setWarehouseBusy(false); }
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? '').trim();
    const number = (key: string) => Number(data.get(key) || 0);
    if (!text('warehouseId')) {
      setMessage('Create or select an active warehouse before adding a product.');
      return;
    }
    const payload: Record<string, unknown> = {
      sku: text('sku'), name: text('name'), category: text('category'),
      unit: text('unit'), warehouseId: text('warehouseId'),
      description: text('description') || undefined,
      imageUrl: text('imageUrl') || undefined,
      specifications: text('specifications') || undefined,
      quantity: number('quantity'), minimumStock: number('minimumStock'),
      reorderLevel: number('reorderLevel'),
      sellingPrice: text('sellingPrice') ? number('sellingPrice') : undefined,
    };
    setBusy(true); setMessage('');
    try {
      const response = await fetch(
        editing ? `${apiBaseUrl}/api/products/${encodeURIComponent(editing.id)}` : `${apiBaseUrl}/api/products`,
        {
          method: editing ? 'PATCH' : 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.error || 'Could not save the product.');
      setMessage(editing ? 'Product updated.' : 'Product created.');
      setEditing(null);
      form.reset();
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save product.');
    } finally {
      setBusy(false);
    }
  }

  async function archiveProduct(product: any) {
    if (!window.confirm(`Archive "${product.name}"? It will no longer be listed as an active product.`)) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch(`${apiBaseUrl}/api/products/${encodeURIComponent(product.id)}`, {
        method: 'DELETE', credentials: 'include',
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result?.error || 'Could not archive this product.');
      }
      setMessage('Product archived.');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to archive product.');
    } finally { setBusy(false); }
  }

  function beginEdit(product: any) {
    setEditing(product);
    setMessage('Editing a product: update the fields below and save.');
  }

  return <section className="space-y-5">
    <div className="rounded-xl border border-[#dedbd1] bg-[#fcfaf5] p-5 md:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-xl font-extrabold">{editing ? 'Edit product' : 'Add a product'}</h2><p className="mt-1 text-sm text-[#74807b]">Products are saved to your factory inventory and can be displayed in the customer marketplace.</p></div>
        {editing && <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-[#d9d7cd] px-3 py-2 text-xs font-bold">Cancel edit</button>}
      </div>
      {message && <p role="status" className="mb-4 rounded-lg border border-[#dedbd1] bg-white p-3 text-sm">{message}</p>}
      {warehouses.length === 0 && !loading && <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4"><h3 className="font-bold text-amber-950">Create your first warehouse</h3><p className="mt-1 text-sm text-amber-900">Products must be stored in an active warehouse. Add one here, then continue with this product form.</p><form onSubmit={createWarehouse} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2"><label className="text-xs font-bold">Warehouse name *<input name="warehouseName" required placeholder="Main Warehouse" className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label><label className="text-xs font-bold">Location<input name="warehouseLocation" placeholder="Building / city / site" className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label><label className="text-xs font-bold">Capacity (optional)<input name="warehouseCapacity" type="number" min="0" step="any" placeholder="e.g. 1000" className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label><label className="text-xs font-bold">Warehouse manager (optional)<input name="warehouseManager" placeholder="Manager name" className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label><div className="md:col-span-2 flex flex-wrap items-center gap-3"><button disabled={warehouseBusy || !factoryId} className="rounded-lg bg-[#176d61] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{warehouseBusy ? 'Creating warehouse…' : 'Create warehouse'}</button>{!factoryId && <span className="text-xs text-amber-900">Your account is not linked to a factory.</span>}</div></form>{warehouseMessage && <p role="status" className="mt-3 text-sm text-amber-950">{warehouseMessage}</p>}</div>}
      <form key={editing?.id ?? "new-product"} id="manufacturer-product-form" onSubmit={saveProduct} className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="text-xs font-bold">SKU *<input name="sku" required defaultValue={editing?.sku ?? ''} className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold">Product name *<input name="name" required defaultValue={editing?.name ?? ''} className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold">Category *<input name="category" required defaultValue={editing?.category ?? ''} className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold">Unit *<input name="unit" required defaultValue={editing?.unit ?? 'pieces'} className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold md:col-span-2">Factory warehouse *<select name="warehouseId" required defaultValue={editing?.warehouseId ?? warehouses[0]?.id ?? ''} className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal"><option value="">Select warehouse</option>{warehouses.map((w:any)=><option key={w.id} value={w.id}>{w.name}{w.location ? ` — ${w.location}` : ''}</option>)}</select></label>
        {!editing && <label className="text-xs font-bold">Initial quantity<input name="quantity" type="number" min="0" step="any" defaultValue="0" className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>}
        <label className="text-xs font-bold">Minimum stock<input name="minimumStock" type="number" min="0" step="any" defaultValue={editing?.minimumStock ?? 0} className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold">Reorder level<input name="reorderLevel" type="number" min="0" step="any" defaultValue={editing?.reorderLevel ?? 0} className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold">Selling price<input name="sellingPrice" type="number" min="0" step="any" defaultValue={editing?.sellingPrice ?? ''} className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold md:col-span-2">Product photo URL<input name="imageUrl" type="url" defaultValue={editing?.imageUrl ?? ''} placeholder="https://…" className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold md:col-span-2">Description<textarea name="description" rows={2} defaultValue={editing?.description ?? ''} className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <label className="text-xs font-bold md:col-span-2">Specifications<textarea name="specifications" rows={2} defaultValue={editing?.specifications ?? ''} placeholder="Dimensions, material, model, grade, etc." className="mt-1 w-full rounded-lg border border-[#d9d7cd] bg-white px-3 py-2.5 text-sm font-normal" /></label>
        <div className="flex flex-wrap gap-2 md:col-span-2"><button disabled={busy || warehouses.length===0} className="rounded-lg bg-[#176d61] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Saving…' : editing ? 'Save changes' : 'Publish product'}</button><button type="button" onClick={() => { setEditing(null); (document.querySelector('#manufacturer-product-form') as HTMLFormElement | null)?.reset(); }} className="rounded-lg border border-[#d9d7cd] px-4 py-3 text-sm font-bold">Clear form</button></div>
      </form>
    </div>
    <div className="rounded-xl border border-[#dedbd1] bg-[#fcfaf5] p-5 md:p-6">
      <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">Your active products</h2><p className="mt-1 text-sm text-[#74807b]">Only products assigned to your factory should appear here.</p></div><button type="button" onClick={() => void load()} className="rounded-lg border border-[#d9d7cd] px-3 py-2 text-xs font-bold">Refresh</button></div>
      {loading ? <p className="text-sm text-[#74807b]">Loading products…</p> : products.length===0 ? <p className="text-sm text-[#74807b]">No active products yet. Use the form above to publish your first product.</p> : <div className="space-y-3">{products.map((p:any)=><article key={p.id} className="flex flex-col justify-between gap-3 rounded-lg border border-[#dedbd1] bg-white p-4 md:flex-row md:items-center"><div className="flex min-w-0 items-start gap-3">{p.imageUrl ? <img src={p.imageUrl} alt="" className="h-16 w-16 rounded-lg object-cover" /> : <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[#edf1e9]"><Package className="h-6 w-6" /></div>}<div className="min-w-0"><h3 className="font-bold">{p.name}</h3><p className="text-xs text-[#74807b]">{p.sku} · {p.category} · Stock: {p.quantity ?? 0} {p.unit}</p>{p.specifications && <p className="mt-1 line-clamp-2 text-xs text-[#74807b]">{p.specifications}</p>}</div></div><div className="flex shrink-0 gap-2"><button type="button" onClick={() => beginEdit(p)} className="rounded-lg border border-[#d9d7cd] px-3 py-2 text-xs font-bold">Edit</button><button type="button" disabled={busy} onClick={() => void archiveProduct(p)} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">Archive</button></div></article>)}</div>}
    </div>
  </section>;
}

function MarketplacePortal({title,subtitle}:{title:string;subtitle:string}) {
  const [,setPath]=useLocation();
  const user=useGetCurrentUser();
  const [path] = useLocation();
  const [view, setView] = useState<'products' | 'marketplace' | 'connections'>(() =>
    path === '/marketplace' ? 'marketplace' : path === '/connections' ? 'connections' : 'products'
  );
  const [connectProduct,setConnectProduct]=useState<any>(null);
  const isManufacturer=user.data?.role==='MANUFACTURER';
  const portalTabs = isManufacturer
  ? [
      { label: 'My Products', value: 'products' as const },
      { label: 'Product Marketplace', value: 'marketplace' as const },
      { label: 'Customer Enquiries', value: 'connections' as const },
    ]
  : [
      { label: 'Browse Products', value: 'marketplace' as const },
      { label: 'My Enquiries', value: 'connections' as const },
    ];
return <main className="grain min-h-[100dvh] bg-[#f4f8fd] text-[#183252]"><header className="flex items-center justify-between border-b border-[#dedbd1] bg-[#fcfaf5] px-6 py-5 md:px-12"><Brand/><button onClick={async()=>{await fetch(`${apiBaseUrl}/api/auth/logout`,{method:'POST',credentials:'include'}).catch(()=>{});setPath('/');window.location.reload();}} className="rounded-lg border border-[#d9d7cd] px-4 py-2 text-xs font-bold">Sign out</button></header><div className="mx-auto max-w-[1320px] px-6 py-8 md:px-12"><div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="font-mono text-[9px] tracking-widest text-[#176d61]">INVIDIRECT ACCOUNT</p><h1 className="mt-2 text-3xl font-extrabold tracking-[-.04em]">{title}</h1><p className="mt-2 text-sm text-[#74807b]">{subtitle}</p></div><div className="flex flex-wrap gap-2">{(isManufacturer?[{label:'My Products',value:'products' as const},{label:'Product Marketplace',value:'marketplace' as const},{label:'Customer Enquiries',value:'connections' as const}]:[{label:'Browse Products',value:'marketplace' as const},{label:'My Enquiries',value:'connections' as const}]).map(tab=><button key={tab.value} onClick={()=>setView(tab.value as 'marketplace'|'connections')} className={`rounded-lg px-4 py-2 text-xs font-bold ${view===tab.value?'bg-[#176d61] text-white':'border border-[#d9d7cd] bg-[#fcfaf5]'}`}>{tab.label}</button>)}</div></div>{view==='marketplace'?<MarketplacePage onConnect={setConnectProduct}/>:view==='connections'?<ConnectionsPage isManufacturer={isManufacturer}/>:<ManufacturerProducts factoryId={user.data?.factoryId}/>}</div>{connectProduct&&<ConnectDialog product={connectProduct} onClose={()=>setConnectProduct(null)} onSaved={()=>{setConnectProduct(null);setView('connections');}}/>}</main>;}

function Workspace() {
  const [path, setPath] = useLocation();
  const [mobileNav, setMobileNav] = useState(false);
  const [sensorDeviceChoice, setSensorDeviceChoice] = useState('');
  const [deviceToken, setDeviceToken] = useState('');
  const [copiedDeviceToken, setCopiedDeviceToken] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const userQuery = useGetCurrentUser();
  const queryClient = useQueryClient();
  useEffect(() => {
    const socket = io(apiBaseUrl || undefined, {
      path: '/api/socket.io',
      withCredentials: true,
      reconnection: true,
    });
    socket.on('connect', () => setRealtimeConnected(true));
    socket.on('disconnect', () => setRealtimeConnected(false));
    socket.on('data:changed', () => { void queryClient.invalidateQueries(); });
    return () => { socket.disconnect(); };
  }, [queryClient]);
  const summary = useGetDashboardSummary();
  const factories = useListFactories();
  const warehouses = useListWarehouses();
  const products = useListProducts();
  const transactions = useListTransactions();
  const suppliers = useListSuppliers();
  const devices = useListDevices();
  const selectedDeviceId = sensorDeviceChoice || devices.data?.[0]?.id || '';
  const selectedSensorDevice = devices.data?.find(device => device.id === selectedDeviceId);
  const readings = useListSensorReadings(selectedDeviceId, { query: { queryKey: getListSensorReadingsQueryKey(selectedDeviceId), enabled: !!selectedDeviceId } });
  const rfidTags = useListRfidTags();
  const alerts = useListAlerts({ status: 'all' });
  const insights = useGetInsights();
  const report = useGetStockMovementReport();
  const users = useListUsers();
  const audit = useListAuditLogs();
  const demoSettings = useGetDemoSettings();
  const health = useHealthCheck();
  const deviceDetail = useGetDevice(selectedDeviceId, { query: { queryKey: getGetDeviceQueryKey(selectedDeviceId), enabled: !!selectedDeviceId } });
  const createFactory = useCreateFactory();
  const updateFactory = useUpdateFactory();
  const deactivateFactory = useDeactivateFactory();
  const createWarehouse = useCreateWarehouse();
  const updateWarehouse = useUpdateWarehouse();
  const deactivateWarehouse = useDeactivateWarehouse();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const createTransaction = useCreateTransaction();
  const createSupplier = useCreateSupplier();
  const updateSupplier = useUpdateSupplier();
  const registerDevice = useRegisterDevice();
  const registerRfidTag = useRegisterRfidTag();
  const ingestSensor = useIngestSensorData();
  const resolveAlert = useResolveAlert();
  const updateUserRole = useUpdateUserRole();
  const generateDemo = useGenerateDemoData();
  const updateDemoSettings = useUpdateDemoSettings();
  const [modal, setModal] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState('');
  const [modalKind, setModalKind] = useState('');
  const [connectProduct, setConnectProduct] = useState<any>(null);
  const route = path === '/' ? '/dashboard' : path;
  const page = nav.find(item => item.path === route);
  const title = page?.label ?? 'Overview';
  const currentUser = userQuery.data;
  const role = currentUser?.role;
  const isManager = Boolean(currentUser && role !== 'VIEWER' && role !== 'CUSTOMER');
  const canManagePage = Boolean(role && ({
    '/factories': ['SUPER_ADMIN', 'FACTORY_ADMIN'],
    '/warehouses': ['SUPER_ADMIN', 'FACTORY_ADMIN', 'WAREHOUSE_MANAGER', 'MANUFACTURER'],
    '/products': ['SUPER_ADMIN', 'FACTORY_ADMIN', 'WAREHOUSE_MANAGER', 'INVENTORY_MANAGER', 'MANUFACTURER'],
    '/transactions': ['SUPER_ADMIN', 'FACTORY_ADMIN', 'WAREHOUSE_MANAGER', 'INVENTORY_MANAGER'],
    '/suppliers': ['SUPER_ADMIN', 'FACTORY_ADMIN', 'INVENTORY_MANAGER'],
    '/iot': ['SUPER_ADMIN', 'FACTORY_ADMIN', 'WAREHOUSE_MANAGER'],
    '/rfid': ['SUPER_ADMIN', 'FACTORY_ADMIN', 'INVENTORY_MANAGER'],
  } as Record<string, string[]>)[route]?.includes(role!));
  const canManageRoles = role === 'SUPER_ADMIN';
  const canGenerateDemo = role === 'SUPER_ADMIN' || role === 'FACTORY_ADMIN';
  const refresh = (...keys: (readonly unknown[])[]) => keys.forEach(queryKey => queryClient.invalidateQueries({ queryKey }));
  const refreshAll = () => refresh(getGetDashboardSummaryQueryKey(), getGetDemoSettingsQueryKey(), getListFactoriesQueryKey(), getListWarehousesQueryKey(), getListProductsQueryKey(), getListTransactionsQueryKey(), getListSuppliersQueryKey(), getListDevicesQueryKey(), getListRfidTagsQueryKey(), getListAlertsQueryKey(), getGetInsightsQueryKey(), getGetStockMovementReportQueryKey(), getListUsersQueryKey(), getListAuditLogsQueryKey());

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    const text = (key: string) => String(data[key] ?? '').trim();
    const number = (key: string, fallback = 0) => text(key) ? Number(text(key)) : fallback;
    const optionalNumber = (key: string) => text(key) ? Number(text(key)) : undefined;
    setActionBusy(true); setNotice('');
    let generatedToken = '';
    try {
      switch (modalKind) {
        case 'factory':
          await createFactory.mutateAsync({ data: { name: text('name'), industryType: text('industryType'), address: text('address'), contactEmail: text('contactEmail'), contactPhone: text('contactPhone') } as any }); break;
        case 'warehouse':
          await createWarehouse.mutateAsync({ data: { factoryId: text('factoryId'), name: text('name'), location: text('location'), capacity: number('capacity'), manager: text('manager') } as any }); break;
        case 'product':
          await createProduct.mutateAsync({ data: { sku: text('sku'), name: text('name'), category: text('category'), unit: text('unit'), description: text('description') || undefined, imageUrl: text('imageUrl') || undefined, specifications: text('specifications') || undefined, quantity: number('quantity'), minimumStock: number('minimumStock'), reorderLevel: number('reorderLevel'), maximumStock: optionalNumber('maximumStock'), warehouseId: text('warehouseId'), storageLocation: text('storageLocation'), supplierId: text('supplierId') || undefined, batchNumber: text('batchNumber') || undefined, unitCost: optionalNumber('unitCost'), sellingPrice: optionalNumber('sellingPrice'),
          minimumOrderQuantity: number('minimumOrderQuantity', 1), } as any },); break;
        case 'transaction':
          await createTransaction.mutateAsync({ data: { productId: text('productId'), type: text('type'), quantity: number('quantity'), sourceWarehouseId: text('sourceWarehouseId') || undefined, targetWarehouseId: text('targetWarehouseId') || undefined, reason: text('reason') } as any }); break;
        case 'supplier':
          await createSupplier.mutateAsync({ data: { name: text('name'), contactPerson: text('contactPerson'), email: text('email'), phone: text('phone'), leadTimeDays: number('leadTimeDays') } as any }); break;
        case 'device':
          { const result = await registerDevice.mutateAsync({ data: { deviceId: text('deviceId'), name: text('name'), deviceType: text('deviceType'), factoryId: text('factoryId'), warehouseId: text('warehouseId') || undefined, productId: text('productId') || undefined, updateInventory: data.updateInventory === 'on', maxTemperature: optionalNumber('maxTemperature'), maxHumidity: optionalNumber('maxHumidity'), sensorType: text('sensorType'), firmwareVersion: text('firmwareVersion') } as any }); generatedToken = (result as any).deviceToken ?? ''; break; }
        case 'rfid':
          await registerRfidTag.mutateAsync({ data: { tagId: text('tagId'), productId: text('productId'), warehouseId: text('warehouseId'), batchNumber: text('batchNumber') || undefined, lotNumber: text('lotNumber') || undefined, location: text('location') || undefined } as any }); break;
      }
      setModal(false); refreshAll();
      if (generatedToken) {
        setDeviceToken(generatedToken);
        setCopiedDeviceToken(false);
        setNotice('Device registered. Copy its authentication token now; it will not be shown again.');
      } else setNotice('Saved to your workspace.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'The change could not be saved. Try again.'); }
    finally { setActionBusy(false); }
  }

  const openForm = (kind: string) => { setModalKind(kind); setModal(true); };
  const actionLabel = ({ '/factories':'Add factory', '/warehouses':'Add warehouse', '/products':'Add product', '/transactions':'Record movement', '/suppliers':'Add supplier' } as Record<string,string>)[route];

  return <div className="grain min-h-[100dvh] bg-[#f4f8fd] text-[#183252]">
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col bg-[#102747] text-[#e8eee6] transition-transform md:translate-x-0 ${mobileNav ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-5"><Brand /><button className="md:hidden" onClick={()=>setMobileNav(false)} aria-label="Close navigation"><X className="h-5 w-5" /></button></div>
      <div className="mx-4 mt-5 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[.04] p-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#35635b] text-xs font-bold">{(currentUser?.name || currentUser?.email || 'OP').slice(0,2).toUpperCase()}</span><div className="min-w-0"><p className="truncate text-xs font-bold">{currentUser?.name || currentUser?.email || 'Operations user'}</p><p className="mt-1 truncate font-mono text-[9px] text-[#9db0ab]">{currentUser?.role?.replaceAll('_',' ') ?? 'WORKSPACE'}</p></div><ChevronDown className="ml-auto h-3.5 w-3.5 text-[#98aaa5]" /></div>
      <nav className="mt-6 flex-1 space-y-5 overflow-y-auto px-3 pb-5">{['OPERATIONS','INTELLIGENCE','ADMINISTRATION'].map(group=><div key={group}><p className="mb-2 px-3 font-mono text-[9px] font-medium tracking-[.17em] text-[#7f9690]">{group}</p><div className="space-y-1">{nav.filter(item=>item.group===group && itemPathAllowedForRole(item.path, role)).map(({label,path:itemPath,icon:Icon})=><Link data-testid={`link-nav-${itemPath.slice(1)}`} key={itemPath} href={itemPath} onClick={()=>setMobileNav(false)} className={`flex items-center gap-3 rounded-lg px-3 py-[9px] text-[12px] font-semibold transition-colors ${route===itemPath?'bg-[#216fe8] text-white':'text-[#bac8c2] hover:bg-white/[.06] hover:text-white'}`}><Icon className="h-[15px] w-[15px]" />{label}{itemPath==='/alerts' && alerts.data?.filter(a=>a.status==='active').length ? <span className="ml-auto rounded-full bg-[#c66b4b] px-1.5 py-0.5 font-mono text-[9px] text-white">{alerts.data.filter(a=>a.status==='active').length}</span>:null}</Link>)}</div></div>)}</nav>
       <div className="mx-4 mb-4 rounded-xl border border-white/10 bg-[#294448] p-3"><div className="flex items-center justify-between"><span className="font-mono text-[9px] tracking-widest text-[#a9bbb4]">API CONNECTION</span><span className={`h-2 w-2 rounded-full ${health.data?.status==='ok'?'bg-[#70c7a1]':'bg-[#d79568]'}`} /></div><p className="mt-2 text-xs font-semibold">{health.data?.status==='ok'?'Service connected':health.isLoading?'Checking service…':'Awaiting service'}</p><p className="mt-1 font-mono text-[9px] text-[#91a49f]">{realtimeConnected?'Live updates connected':'Live updates disconnected'}</p></div>
       <button onClick={async()=>{await fetch(`${apiBaseUrl}/api/auth/logout`,{method:'POST',credentials:'include'}).catch(()=>{});queryClient.clear();setPath('/');window.location.reload();}} className="flex items-center gap-3 border-t border-white/10 px-6 py-4 text-xs font-bold text-[#b9c8c2] hover:text-white"><LogOut className="h-4 w-4" /> Sign out</button>
    </aside>
    {mobileNav&&<button className="fixed inset-0 z-30 bg-[#122426]/55 md:hidden" onClick={()=>setMobileNav(false)} aria-label="Dismiss navigation" />}
    <div className="min-h-[100dvh] md:pl-[252px]">
      <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-[#dce7f5] bg-white/95 px-5 backdrop-blur-md md:px-9">
        <div className="flex items-center gap-3"><button className="rounded-lg p-2 hover:bg-[#eae8de] md:hidden" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu className="h-5 w-5" /></button><div><p className="font-mono text-[9px] tracking-[.16em] text-[#89918b]">INVIDIRECT / WORKSPACE</p><h1 className="mt-0.5 text-lg font-extrabold tracking-[-.04em]">{title}</h1></div></div>
        <div className="flex items-center gap-2 md:gap-4"><div className="hidden items-center gap-2 rounded-full border border-[#c6d7cf] bg-[#eaf1e9] px-3 py-1.5 sm:flex"><span className={`h-1.5 w-1.5 rounded-full ${health.data?.status==='ok'?'bg-[#176d61]':'bg-[#c1904f]'}`} /><span className="font-mono text-[9px] tracking-wider text-[#176d61]">SERVICE {health.data?.status?.toUpperCase()??'CHECKING'}</span></div><span className="hidden font-mono text-[10px] text-[#828e89] md:inline">{new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</span><button onClick={()=>setPath('/settings')} className="rounded-lg border border-[#dedbd1] p-2.5 hover:bg-white" aria-label="Settings"><Settings2 className="h-4 w-4" /></button></div>
      </header>
      <main className="mx-auto max-w-[1500px] px-5 py-7 md:px-9 md:py-9">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="font-mono text-[9px] tracking-[.15em] text-[#89918b]">OPERATIONS / {title.toUpperCase()}</p><h2 className="mt-2 text-[26px] font-extrabold tracking-[-.055em]">{route==='/dashboard'?'Your network, at a glance':title}</h2><p className="mt-1 text-sm text-[#75817d]">{pageSubtitle(route)}</p></div><div className="flex items-center gap-2">{actionLabel&&canManagePage&&<button data-testid={`button-add-${route.slice(1)}`} onClick={()=>openForm(route==='/iot'?'device':route==='/rfid'?'rfid':route.slice(1).replace(/s$/,''))} className="rounded-lg bg-[#176d61] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#12584f]"><Plus className="mr-2 inline h-4 w-4" />{actionLabel}</button>}</div></div>
        {notice&&<div className="mb-5 flex items-center gap-2 rounded-lg border border-[#c8ddd1] bg-[#edf5ee] px-4 py-3 text-sm text-[#28624d]"><Check className="h-4 w-4" />{notice}<button className="ml-auto" onClick={()=>setNotice('')}><X className="h-4 w-4" /></button></div>}
        {route==='/dashboard'&&<DashboardPage summary={summary} alerts={alerts.data??[]} products={products.data??[]} transactions={transactions.data??[]} isLoading={summary.isLoading} isError={summary.isError} retry={()=>summary.refetch()} simulated={summary.data?.isSimulated} />}
        {route==='/factories'&&<DataPage title="Factories" loading={factories.isLoading} error={factories.isError} retry={()=>factories.refetch()} filter={filter} setFilter={setFilter} rows={factories.data??[]} columns={['name','industryType','address','contactEmail','status','isSimulated']} rowId="id" isManager={canManagePage} onUpdate={async (id,row)=>{await updateFactory.mutateAsync({id,data:{status:row.status==='active'?'inactive':'active'} as any});refreshAll();}} onDelete={async id=>{if(confirm('Deactivate this factory?')){await deactivateFactory.mutateAsync({id});refreshAll();}}}/>}
        {route==='/warehouses'&&<DataPage title="Warehouses" loading={warehouses.isLoading} error={warehouses.isError} retry={()=>warehouses.refetch()} filter={filter} setFilter={setFilter} rows={warehouses.data??[]} columns={['name','factoryName','location','capacity','manager','status','isSimulated']} rowId="id" isManager={canManagePage} onUpdate={async(id,row)=>{await updateWarehouse.mutateAsync({id,data:{status:row.status==='active'?'inactive':'active'} as any});refreshAll();}} onDelete={async id=>{if(confirm('Deactivate this warehouse?')){await deactivateWarehouse.mutateAsync({id});refreshAll();}}}/>}
        {route==='/marketplace'&&<MarketplacePage onConnect={setConnectProduct} />}
        {route==='/connections'&&<ConnectionsPage isManufacturer={isManager} />}
        {route==='/products'&&<DataPage title="Products" loading={products.isLoading} error={products.isError} retry={()=>products.refetch()} filter={filter} setFilter={setFilter} rows={products.data??[]} columns={['sku','name','category','quantity','unit','warehouseName','stockStatus','supplierName','isSimulated']} rowId="id" isManager={canManagePage} onUpdate={async(id,row)=>{const next=prompt(`Set the reorder threshold for ${row.name}`,String(row.reorderLevel));if(next===null||!Number.isFinite(Number(next)))return;const imageUrl=prompt('Product photo URL (optional)',row.imageUrl??'');if(imageUrl===null)return;const specifications=prompt('Product specifications (one item per line)',row.specifications??'');if(specifications===null)return;await updateProduct.mutateAsync({id,data:{reorderLevel:Number(next),imageUrl:imageUrl.trim()||undefined,specifications:specifications.trim()||undefined} as any});refreshAll();}}/>}
        {route==='/transactions'&&<DataPage title="Transactions" loading={transactions.isLoading} error={transactions.isError} retry={()=>transactions.refetch()} filter={filter} setFilter={setFilter} rows={transactions.data??[]} columns={['timestamp','productName','type','quantity','unit','sourceWarehouseId','targetWarehouseId','reason','userId','isSimulated']} rowId="id" isManager={canManagePage} />}
        {route==='/suppliers'&&<DataPage title="Suppliers" loading={suppliers.isLoading} error={suppliers.isError} retry={()=>suppliers.refetch()} filter={filter} setFilter={setFilter} rows={suppliers.data??[]} columns={['name','contactPerson','email','phone','leadTimeDays','status','isSimulated']} rowId="id" isManager={canManagePage} onUpdate={async(id,row)=>{await updateSupplier.mutateAsync({id,data:{status:row.status==='active'?'inactive':'active'} as any});refreshAll();}}/>}
        {route==='/alerts'&&<AlertsPage alerts={alerts.data??[]} loading={alerts.isLoading} error={alerts.isError} retry={()=>alerts.refetch()} onResolve={async(alert:Alert)=>{await resolveAlert.mutateAsync({id:alert.id});refresh(getListAlertsQueryKey());}} isManager={isManager}/>}
        {route==='/insights'&&<InsightsPage response={insights.data} loading={insights.isLoading} error={insights.isError} retry={()=>insights.refetch()}/>}
        {route==='/reports'&&<ReportsPage summary={summary.data} report={report.data} loading={report.isLoading} error={report.isError} retry={()=>report.refetch()} />}
        {route==='/owner'&&<OwnerDashboard users={users.data??[]} factories={factories.data??[]} warehouses={warehouses.data??[]} products={products.data??[]} devices={devices.data??[]} alerts={alerts.data??[]} connectionsApiBaseUrl={apiBaseUrl} isOwner={role==='SUPER_ADMIN'} />}
        {route==='/users'&&<UsersPage users={users.data??[]} currentUserId={currentUser?.id} loading={users.isLoading} error={users.isError} retry={()=>users.refetch()} canManageRoles={canManageRoles} onRole={async(id,role)=>{await updateUserRole.mutateAsync({id,data:{role} as any});refresh(getListUsersQueryKey());}}/>}
        {route==='/audit'&&<AuditPage logs={audit.data??[]} loading={audit.isLoading} error={audit.isError} retry={()=>audit.refetch()}/>}
        {route==='/settings'&&<SettingsPage health={health.data?.status} demoSettings={demoSettings.data} canGenerateDemo={canGenerateDemo} canToggleDemo={canManageRoles} onToggleDemo={async(enabled)=>{await updateDemoSettings.mutateAsync({data:{enabled} as any});refresh(getGetDemoSettingsQueryKey());setNotice(`Demo data generation ${enabled?'enabled':'disabled'}.`);}} onDemo={async()=>{if(confirm('Generate sample workspace data? This adds records to your current workspace.')){try{await generateDemo.mutateAsync();refreshAll();setNotice('Simulated demo records were added to this workspace.');}catch(error){setNotice(error instanceof Error?error.message:'Demo data could not be generated.');}}}} />}
      </main>
      <footer className="mx-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#dedbd1] py-5 text-[10px] text-[#828d87] md:mx-9"><span>InviDirect <span className="mx-1">·</span> Inventory | Connect | Grow</span><span className="mono">SERVICE {health.data?.status?.toUpperCase() ?? 'CHECKING'} <span className="mx-2">/</span> ROLE {currentUser?.role ?? '…'}</span></footer>
    </div>
    {modal&&<FormDialog kind={modalKind} busy={actionBusy} onClose={()=>setModal(false)} onSubmit={submitForm} factories={factories.data??[]} warehouses={warehouses.data??[]} products={products.data??[]} suppliers={suppliers.data??[]} devices={devices.data??[]}/>}
    {connectProduct&&<ConnectDialog product={connectProduct} onClose={()=>setConnectProduct(null)} onSaved={()=>{setConnectProduct(null);setPath('/connections');}}/>}
  </div>;
}

function pageSubtitle(route: string) {
  const copy: Record<string,string> = {
    '/dashboard':'Your inventory position, movement history and priorities at a glance.',
    '/factories':'Sites and contacts in your factory-independent network.',
    '/warehouses':'Capacity and ownership across every storage location.',
    '/products':'Current stock position, catalog details, and reorder state.',
    '/marketplace':'Browse products shared by factories and connect directly with the manufacturer.',
    '/connections':'Direct enquiries between customers and manufacturers, with product context attached.',
    '/transactions':'A traceable ledger of movements and adjustments.',
    '/suppliers':'Lead times and partner contact details.',
    
    '/alerts':'Exceptions requiring attention across the network.',
    '/insights':'Recommendations grounded in observed inventory history.',
    '/reports':'Stock movement and value, reported from your API data.',
    '/owner':'Platform-level visibility for the InviDirect application owner.',
    '/users':'Workspace membership and role-based access.',
    '/audit':'A chronological record of changes made in the workspace.',
    '/settings':'Service connection, integration notes, and controlled demo data.',
  };
  return copy[route] ?? 'Live operational context across your network.';
}

function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-[#e0ddd3] bg-[#fcfaf5] shadow-[0_3px_14px_-12px_rgba(40,53,51,.2)] ${className}`}>{children}</section>;
}
function PanelHead({ label, title, right }: { label?: string; title: string; right?: React.ReactNode }) {
  return <div className="flex items-center justify-between border-b border-[#e8e5dc] px-5 py-4"><div>{label&&<p className="font-mono text-[9px] tracking-[.15em] text-[#89928d]">{label}</p>}<h3 className="mt-0.5 text-sm font-extrabold tracking-[-.02em]">{title}</h3></div>{right}</div>;
}
function Stat({ label, value, note, icon: Icon, tint='green' }: { label: string; value: React.ReactNode; note: string; icon: typeof Boxes; tint?: string }) {
  return <Panel className="p-4 md:p-5"><div className="flex items-start justify-between"><span className="font-mono text-[9px] tracking-[.13em] text-[#818c87]">{label}</span><span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tint==='orange'?'bg-[#f8ece1] text-[#bb6843]':tint==='blue'?'bg-[#e8f0ed] text-[#497b70]':'bg-[#e6f0e9] text-[#176d61]'}`}><Icon className="h-4 w-4"/></span></div><p className="mt-4 text-[27px] font-extrabold tracking-[-.06em]">{value}</p><p className="mt-1 text-[10px] text-[#82908a]">{note}</p></Panel>;
}

function DashboardPage({ summary, alerts, products, transactions, isLoading, isError, retry, simulated }: { summary:any; alerts:Alert[]; products:Product[]; transactions:Transaction[]; isLoading:boolean; isError:boolean; retry:()=>void; simulated?:boolean }) {
  if (isLoading) return <LoadingGrid/>;
  if (isError) return <ErrorState retry={retry}/>;
  const s=summary.data;
  if(!s) return <EmptyState title="Your inventory dashboard is getting ready" copy="Once your workspace has operational records, live inventory metrics will appear here."/>;
  const moves=s.stockMovement??[];
  const peak=Math.max(1,...moves.map((p:any)=>Math.max(p.stockIn||0,p.stockOut||0)));
  const low=products.filter(p=>p.stockStatus==='low'||p.stockStatus==='out').slice(0,5);
  const activeAlerts=alerts.filter(a=>a.status==='active').slice(0,4);
  const topProducts=[...products].sort((a:any,b:any)=>(Number(b.quantity)||0)-(Number(a.quantity)||0)).slice(0,5);
  const recent=transactions.slice(0,5);
  return <div className="invidirect-dashboard enter space-y-5">
    {simulated&&<SimulatedBanner/>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="id-kpi"><span className="id-kpi-icon blue"><Package className="h-5 w-5"/></span><div><p>Total Products</p><strong>{Number(s.productCount||0).toLocaleString()}</strong><small>Active catalog items</small></div></div>
      <div className="id-kpi"><span className="id-kpi-icon violet"><WarehouseIcon className="h-5 w-5"/></span><div><p>Total Warehouses</p><strong>{Number(s.warehouseCount||0).toLocaleString()}</strong><small>Across your workspace</small></div></div>
      <div className="id-kpi"><span className="id-kpi-icon mint"><Boxes className="h-5 w-5"/></span><div><p>Total Stock Value</p><strong>{s.inventoryValue==null?'—':`₹${formatValue(s.inventoryValue)}`}</strong><small>Based on recorded unit costs</small></div></div>
      <div className="id-kpi"><span className="id-kpi-icon rose"><AlertTriangle className="h-5 w-5"/></span><div><p>Low Stock Items</p><strong>{Number(s.lowStockCount||0)}</strong><small>{Number(s.outOfStockCount||0)} currently out of stock</small></div></div>
    </div>
    <div className="grid gap-5 2xl:grid-cols-[minmax(0,1.75fr)_minmax(280px,.8fr)]">
      <div className="space-y-5 min-w-0">
        <Panel className="id-panel overflow-hidden"><div className="id-intelligence-head"><div className="flex items-start gap-3"><span className="id-spark"><Sparkles className="h-6 w-6"/></span><div><h3>Inventory Intelligence</h3><p>Live stock movement and practical replenishment signals</p></div><span className="id-ai-badge">INSIGHTS</span></div><Link href="/insights" className="id-outline-button">View insights <ArrowRight className="ml-1 inline h-3.5 w-3.5"/></Link></div>
          <div className="grid gap-4 p-5 lg:grid-cols-[minmax(180px,.65fr)_minmax(0,1.5fr)]">
            <div className="space-y-3"><div className="id-subcard"><p className="id-overline">INVENTORY HEALTH</p><div className="mt-3 flex items-center justify-between"><span className="text-sm font-bold">Stock status</span><span className="id-status-good">Live data</span></div><div className="mt-4 grid grid-cols-2 gap-3"><div><strong className="id-big-number">{Number(s.totalQuantity||0).toLocaleString()}</strong><small className="id-caption">Units on hand</small></div><div><strong className="id-big-number">{Math.max(0,products.length-low.length)}</strong><small className="id-caption">Healthy products*</small></div></div><p className="id-footnote">*Calculated from the products currently returned by your workspace.</p></div>
              <div className="id-subcard"><p className="id-overline">REORDER WATCH</p>{low.length?low.slice(0,3).map(p=><div key={p.id} className="id-mini-product"><span className="id-alert-dot"/><div className="min-w-0 flex-1"><b className="truncate">{p.name}</b><small>{p.sku}</small></div><strong>{p.quantity} {p.unit}</strong></div>):<p className="mt-3 text-xs text-slate-500">No low-stock products detected.</p>}<Link href="/products" className="id-text-link mt-3 inline-flex">Manage products <ArrowRight className="ml-1 h-3 w-3"/></Link></div>
            </div>
            <div className="id-chart-card"><div className="flex flex-wrap items-start justify-between gap-3"><div><h4>Stock In vs. Stock Out</h4><p>Recorded inventory movements</p></div><div className="flex gap-3 text-[11px]"><span className="flex items-center gap-1.5"><i className="id-legend-in"/> Stock in</span><span className="flex items-center gap-1.5"><i className="id-legend-out"/> Stock out</span></div></div>
              <div className="id-chart-grid mt-5"><div className="id-y-labels"><span>{peak}</span><span>{Math.round(peak*.66)}</span><span>{Math.round(peak*.33)}</span><span>0</span></div><div className="id-bars">{moves.length?moves.slice(-10).map((point:any)=><div className="id-bar-group" key={point.date} title={`${new Date(point.date).toLocaleDateString()}: ${point.stockIn||0} in, ${point.stockOut||0} out`}><div className="id-bar-pair"><i className="id-bar-in" style={{height:`${Math.max(2,((point.stockIn||0)/peak)*100)}%`}}/><i className="id-bar-out" style={{height:`${Math.max(2,((point.stockOut||0)/peak)*100)}%`}}/></div><small>{new Date(point.date).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</small></div>):<div className="id-chart-empty">Stock movement history will appear here after transactions are recorded.</div>}</div></div>
              <div className="id-chart-note"><Activity className="h-3.5 w-3.5"/> Historical movement only — no forecast is shown until there is sufficient usable demand history.</div>
            </div>
          </div>
        </Panel>
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel className="id-panel overflow-hidden"><PanelHead title="Stock Levels" right={<Link href="/products" className="id-text-link">View all <ArrowRight className="ml-1 inline h-3 w-3"/></Link>}/>{products.length?<div className="overflow-x-auto"><table className="id-table w-full min-w-[430px] text-left"><thead><tr><th>Product</th><th>Current stock</th><th>Status</th></tr></thead><tbody>{products.slice(0,5).map(p=><tr key={p.id}><td><b>{p.name}</b><small>{p.sku}</small></td><td>{Number(p.quantity||0).toLocaleString()} {p.unit}</td><td><span className={`id-pill ${p.stockStatus==='out'?'danger':p.stockStatus==='low'?'warning':'success'}`}>{p.stockStatus||'unknown'}</span></td></tr>)}</tbody></table></div>:<EmptyInline text="Products you add will appear here."/>}</Panel>
          <Panel className="id-panel overflow-hidden"><PanelHead title="Recent Transactions" right={<Link href="/transactions" className="id-text-link">View all <ArrowRight className="ml-1 inline h-3 w-3"/></Link>}/>{recent.length?<div className="divide-y divide-slate-100">{recent.map((t:any)=><div key={t.id} className="id-activity-row"><span className="id-activity-icon"><ArrowDownLeft className="h-4 w-4"/></span><div className="min-w-0 flex-1"><b>{t.productName||t.productId||'Inventory movement'}</b><small>{t.type||'Movement'} · {t.timestamp?relative(t.timestamp):'Recently recorded'}</small></div><strong>{t.quantity??'—'}</strong></div>)}</div>:<EmptyInline text="Recorded stock movements will appear here."/>}</Panel>
        </div>
      </div>
      <div className="space-y-5 min-w-0">
        <Panel className="id-panel overflow-hidden"><PanelHead title="Quick Alerts" right={<Link href="/alerts" className="id-text-link">View all <ArrowRight className="ml-1 inline h-3 w-3"/></Link>}/>{activeAlerts.length? <div className="divide-y divide-slate-100">{activeAlerts.map(a=><div key={a.id} className="id-alert-row"><Severity severity={a.severity}/><div className="min-w-0 flex-1"><b>{a.message}</b><small>{a.entityName??a.type} · {relative(a.timestamp)}</small></div></div>)}</div>:low.length?<div className="divide-y divide-slate-100">{low.slice(0,4).map(p=><div key={p.id} className="id-alert-row"><span className="id-alert-icon"><AlertTriangle className="h-4 w-4"/></span><div className="min-w-0 flex-1"><b>{p.name}</b><small>{p.stockStatus==='out'?'Out of stock':'Below reorder threshold'} · {p.quantity} {p.unit} remaining</small></div></div>)}</div>:<EmptyInline text="No active alerts right now."/>}</Panel>
        <Panel className="id-panel overflow-hidden"><PanelHead title="Top Products by Stock" right={<Link href="/products" className="id-text-link">Catalog <ArrowRight className="ml-1 inline h-3 w-3"/></Link>}/><div className="space-y-4 p-5">{topProducts.length?topProducts.map(p=>{const max=Math.max(1,...topProducts.map(x=>Number(x.quantity)||0));return <div key={p.id}><div className="mb-1.5 flex items-center justify-between gap-2"><span className="truncate text-xs font-semibold text-slate-700">{p.name}</span><span className="shrink-0 text-[11px] text-slate-500">{Number(p.quantity||0).toLocaleString()} {p.unit}</span></div><div className="id-progress"><span style={{width:`${Math.max(2,((Number(p.quantity)||0)/max)*100)}%`}}/></div></div>}):<EmptyInline text="Add products to see stock distribution."/>}</div></Panel>
        <Panel className="id-panel overflow-hidden"><PanelHead title="Direct Connect" right={<Link href="/connections" className="id-text-link">Open inbox <ArrowRight className="ml-1 inline h-3 w-3"/></Link>}/><div className="p-5"><div className="flex items-start gap-3"><span className="id-connect-icon"><Send className="h-5 w-5"/></span><div><b className="text-sm">Customer enquiries, connected</b><p className="mt-1 text-xs leading-5 text-slate-500">Keep product specifications and customer-to-manufacturer conversations in one place.</p><Link href="/marketplace" className="id-primary-button mt-4 inline-flex">Browse marketplace <ArrowRight className="ml-2 h-3.5 w-3.5"/></Link></div></div></div></Panel>
      </div>
    </div>
  </div>;
}

function DataPage({ title, rows, columns, rowId, loading, error, retry, filter, setFilter, isManager, onUpdate, onDelete }: { title:string; rows:any[]; columns:string[]; rowId:string; loading:boolean; error:boolean; retry:()=>void; filter:string; setFilter:(value:string)=>void; isManager:boolean; onUpdate?:(id:string,row:any)=>Promise<void>; onDelete?:(id:string)=>Promise<void> }) {
  const filtered=rows.filter(row=>JSON.stringify(row).toLowerCase().includes(filter.toLowerCase()));
  return <Panel className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e5dc] px-5 py-4"><div><p className="font-mono text-[9px] tracking-[.15em] text-[#89928d]">{rows.length} RECORDS</p><h3 className="mt-1 text-sm font-extrabold">{title} register</h3></div><label className="flex min-w-[220px] items-center gap-2 rounded-lg border border-[#dedbd1] bg-[#f9f7f0] px-3 py-2"><Search className="h-3.5 w-3.5 text-[#89938d]"/><input data-testid={`input-search-${title.toLowerCase()}`} value={filter} onChange={e=>setFilter(e.target.value)} placeholder={`Search ${title.toLowerCase()}…`} className="w-full bg-transparent text-xs outline-none placeholder:text-[#a2aaa4]"/></label></div>
    {loading?<SkeletonTable/>:error?<ErrorState retry={retry}/>:!filtered.length?<EmptyState title={filter?`No ${title.toLowerCase()} match`:`No ${title.toLowerCase()} yet`} copy={filter?'Adjust the search to find a record.':'Records appear here as they are added through your workspace and API.'}/>:<div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead><tr className="bg-[#f7f5ee]">{columns.map(col=><th key={col} className="px-5 py-3 font-mono text-[9px] font-medium uppercase tracking-[.12em] text-[#86918b]">{humanize(col)}</th>)}{(onUpdate||onDelete)&&<th className="px-5 py-3 text-right font-mono text-[9px] font-medium uppercase tracking-[.12em] text-[#86918b]">ACTION</th>}</tr></thead><tbody className="divide-y divide-[#edeae2]">{filtered.map(row=><tr key={row[rowId]} data-testid={`row-${title.toLowerCase()}-${row[rowId]}`} className="transition-colors hover:bg-[#f8f6ef]">{columns.map((col,i)=><td key={col} className={`max-w-[240px] px-5 py-3.5 text-xs ${i===0?'font-bold':'text-[#64716e]'}`}>{cellValue(col,row[col],row)}</td>)}{(onUpdate||onDelete)&&<td className="px-5 py-3 text-right">{isManager&&<div className="inline-flex gap-2">{onUpdate&&<button data-testid={`button-update-${row[rowId]}`} onClick={()=>onUpdate(row[rowId],row)} className="rounded-md border border-[#d9ddd3] px-2.5 py-1.5 text-[10px] font-bold text-[#176d61] hover:bg-[#edf2e9]">{row.status==='inactive'?'Activate':'Toggle status'}</button>}{onDelete&&<button data-testid={`button-deactivate-${row[rowId]}`} onClick={()=>onDelete(row[rowId])} className="rounded-md px-2 py-1.5 text-[10px] font-bold text-[#a75b46] hover:bg-[#f8ebe5]">Deactivate</button>}</div>}</td>}</tr>)}</tbody></table></div>}
    <div className="flex items-center justify-between border-t border-[#e8e5dc] px-5 py-3 text-[10px] text-[#89928d]"><span>Showing {filtered.length} of {rows.length} records</span><span className="mono">SOURCE / API</span></div>
  </Panel>;
}
function cellValue(key:string,value:any,row:any) {
  if(value==null||value==='')return <span className="text-[#a2aaa4]">—</span>;
  if(key==='isSimulated')return <DataSource simulated={Boolean(value)}/>;
  if(key==='status'||key==='stockStatus')return <StatusPill value={String(value)}/>;
  if(key==='timestamp'||key==='createdAt'||key==='updatedAt'||key==='lastSeen')return <span className="whitespace-nowrap font-mono text-[10px]">{new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span>;
  if(key==='quantity'&&row.unit)return <span className="font-mono">{value} <span className="text-[#89938e]">{row.unit}</span></span>;
  if(key==='capacity')return <span className="font-mono">{Number(value).toLocaleString()} <span className="text-[#89938e]">units</span></span>;
  if(typeof value==='number')return <span className="font-mono">{value.toLocaleString()}</span>;
  return <span className={key==='sku'||key==='deviceId'||key==='id'?'font-mono text-[10px]':''}>{String(value).length>54?`${String(value).slice(0,52)}…`:String(value)}</span>;
}
function humanize(value:string){return value.replace(/([A-Z])/g,' $1').replace(/_/g,' ').toUpperCase();}
function StatusPill({value}:{value:string}) {
  const val = value.toLowerCase();
  const green = ['active','healthy','online','sufficient','resolved'].includes(val);
  const red = ['out','critical','high','offline'].includes(val);
  const pillClass = 'inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-mono text-[9px] uppercase ' +
    (green ? 'bg-[#e8f2e9] text-[#286750]' : red ? 'bg-[#f8e9e5] text-[#a74d40]' : 'bg-[#f6efe1] text-[#9b6a3f]');
  const dotClass = 'h-1.5 w-1.5 rounded-full ' +
    (green ? 'bg-[#378365]' : red ? 'bg-[#bd594b]' : 'bg-[#c1904f]');
  return <span className={pillClass}><span className={dotClass} />{value}</span>;
}

function TransactionTable({rows}:{rows:Transaction[]}) {
  if(!rows.length)return <EmptyInline text="No transactions recorded yet."/>;
  return <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left"><thead><tr className="bg-[#f7f5ee]">{['Product','Movement','Quantity','When','Source'].map(x=><th key={x} className="px-5 py-2.5 font-mono text-[9px] font-medium uppercase tracking-wider text-[#89928d]">{x}</th>)}</tr></thead><tbody className="divide-y divide-[#edeae2]">{rows.map(row=><tr key={row.id} className="text-xs"><td className="px-5 py-3 font-bold">{row.productName}</td><td className="px-5 py-3"><TypeLabel type={row.type}/></td><td className="px-5 py-3 font-mono">{row.quantity} <span className="text-[#89928d]">{row.unit}</span></td><td className="px-5 py-3 font-mono text-[10px] text-[#78837f]">{relative(row.timestamp)}</td><td className="px-5 py-3"><DataSource simulated={row.isSimulated}/></td></tr>)}</tbody></table></div>;
}
function TypeLabel({type}:{type:string}){return <span className="flex items-center gap-2 text-[#536461]">{type==='stock_in'?<ArrowDownLeft className="h-3.5 w-3.5 text-[#277b65]"/>:type==='stock_out'?<ArrowUpRight className="h-3.5 w-3.5 text-[#bd714a]"/>:<ArrowRight className="h-3.5 w-3.5 text-[#527b81]"/>}{humanize(type).toLowerCase()}</span>}
function DataSource({simulated}:{simulated?:boolean}) {
  const className = simulated
    ? 'rounded px-1.5 py-1 font-mono text-[8px] tracking-wide bg-[#f8eee0] text-[#a56a40]'
    : 'rounded px-1.5 py-1 font-mono text-[8px] tracking-wide bg-[#e9f2ea] text-[#367259]';
  return <span className={className}>{simulated?'SIMULATED':'API'}</span>;
}
function SourcePill({source}:{source:string}) {
  const className = source === 'live'
    ? 'rounded px-1.5 py-1 font-mono text-[8px] tracking-wide bg-[#e6f1e8] text-[#286b55]'
    : 'rounded px-1.5 py-1 font-mono text-[8px] tracking-wide bg-[#f8eee0] text-[#a56a40]';
  return <span className={className}>{source==='live'?'LIVE':'SIMULATED'}</span>;
}

function AlertsPage({alerts,loading,error,retry,onResolve,isManager}:{alerts:Alert[];loading:boolean;error:boolean;retry:()=>void;onResolve:(a:Alert)=>Promise<void>;isManager:boolean}) {
  const [status,setStatus]=useState('all');
  const view=alerts.filter(a=>status==='all'||a.status===status);
  return <Panel className="overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e5dc] px-5 py-4"><div><p className="font-mono text-[9px] tracking-widest text-[#89928d]">{alerts.filter(a=>a.status==='active').length} OPEN</p><h3 className="mt-1 text-sm font-extrabold">Alert register</h3></div><select value={status} onChange={event=>setStatus(event.target.value)} className="rounded-lg border border-[#dedbd1] bg-[#f9f7f0] px-3 py-2 text-xs"><option value="all">All alerts</option><option value="active">Active</option><option value="resolved">Resolved</option></select></div>
    {loading?<SkeletonTable/>:error?<ErrorState retry={retry}/>:!view.length?<EmptyState title="No alerts to show" copy="Alerts appear when inventory levels or stock movements need attention."/>:<div className="divide-y divide-[#edeae2]">{view.map(alert=><article key={alert.id} className="flex flex-wrap items-start gap-4 px-5 py-4"><Severity severity={alert.severity}/><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="text-sm font-bold">{alert.message}</h4><StatusPill value={alert.status}/><DataSource simulated={alert.isSimulated}/></div><p className="mt-1 text-xs text-[#75817d]">{alert.entityName??alert.type} · {alert.type} · {relative(alert.timestamp)}</p><p className="mt-2 font-mono text-[9px] text-[#929b95]">ID {alert.id}{alert.warehouseId?` · WH ${alert.warehouseId}`:''}</p></div>{alert.status==='active'&&isManager&&<button onClick={()=>onResolve(alert)} className="rounded-lg border border-[#d7ddd4] px-3 py-2 text-[10px] font-bold text-[#176d61] hover:bg-[#edf2e9]"><Check className="mr-1 inline h-3.5 w-3.5"/>Resolve</button>}</article>)}</div>}
  </Panel>;
}
function Severity({severity}:{severity:string}){const c=severity==='CRITICAL'||severity==='HIGH'?'bg-[#f8e7e2] text-[#ae4d3f]':severity==='MEDIUM'?'bg-[#f8eee0] text-[#a76c3f]':'bg-[#e7f0e9] text-[#34735a]';return <span className={`mt-0.5 inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 ${c}`}><AlertTriangle className="h-4 w-4"/></span>}

function InsightsPage({response,loading,error,retry}:{response:any;loading:boolean;error:boolean;retry:()=>void}) {
  if(loading)return <LoadingGrid/>;
  if(error)return <ErrorState retry={retry}/>;
  if(!response)return <EmptyState title="No insight response" copy="Recommendations will be shown only when returned by the API with their confidence state."/>;
  const items=response.insights??[];
  return <div className="space-y-5"><Panel className="border-[#cfe0d3] bg-[#edf4ed] p-4"><div className="flex items-start gap-3"><Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#176d61]"/><div><p className="text-sm font-extrabold text-[#254f45]">InviDirect Inventory Intelligence</p><p className="mt-1 text-xs leading-5 text-[#547066]">Evidence-based analytics from your recorded stock-out history. Estimates require at least three non-simulated stock-out events spanning seven days; limited history is marked rather than guessed.</p></div></div></Panel><div className="grid gap-3 md:grid-cols-3"><Stat label="RECOMMENDATIONS" value={items.length} note="Returned from current inventory data" icon={Sparkles}/><Stat label="INSUFFICIENT DATA" value={response.insufficientDataCount} note="Not enough history for a reliable estimate" icon={CircleHelp} tint="orange"/><Stat label="GENERATED" value={response.generatedAt?new Date(response.generatedAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'—'} note="API response timestamp" icon={Activity} tint="blue"/></div>{response.insufficientDataCount>0&&<div className="flex gap-3 rounded-xl border border-[#eadbc6] bg-[#fbf3e6] p-4"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-[#a66d42]"/><div><p className="text-xs font-extrabold text-[#765436]">Insufficient data for {response.insufficientDataCount} item{response.insufficientDataCount===1?'':'s'}</p><p className="mt-1 text-xs leading-5 text-[#876d54]">We do not infer reorder timing when the observed history is too limited. These items are explicitly marked below.</p></div></div>}<div className="grid gap-3 lg:grid-cols-2">{items.map((ins:any)=><Panel key={ins.productId} className="p-5"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-[9px] tracking-widest text-[#87918b]">PRODUCT / {ins.productId}</p><h3 className="mt-1 text-lg font-extrabold tracking-[-.04em]">{ins.productName}</h3></div><StatusPill value={ins.confidence}/></div><p className="mt-4 border-l-2 border-[#d5e3d8] pl-3 text-sm leading-6 text-[#64716d]">{ins.reason}</p>{ins.confidence==='insufficient'?<div className="mt-4 rounded-lg bg-[#f8f2e7] p-3 text-xs leading-5 text-[#8b7156]">Insufficient data: usage history does not support a confident reorder estimate. No recommended quantity or date is presented.</div>:<div className="mt-5 grid grid-cols-2 gap-3">{[['DAILY USAGE',ins.averageDailyUsage==null?'—':`${ins.averageDailyUsage} / day`],['DAYS TO REORDER',ins.daysUntilReorder==null?'—':ins.daysUntilReorder],['SUGGESTED QTY',ins.recommendedQuantity??'—'],['ESTIMATED DATE',ins.estimatedReorderDate?new Date(ins.estimatedReorderDate).toLocaleDateString():'—']].map(([l,v])=><div key={String(l)} className="rounded-lg bg-[#f6f5ee] p-3"><p className="font-mono text-[8px] tracking-wider text-[#8a948e]">{l}</p><p className="mt-2 text-sm font-bold">{v}</p></div>)}</div>}{ins.anomaly&&<p className="mt-3 text-[10px] font-bold text-[#a85e43]">Anomaly detected in observed usage.</p>}</Panel>)}{!items.length&&<div className="lg:col-span-2"><EmptyState title="No recommendations returned" copy="The API returned no insight records. No recommendations have been fabricated."/></div>}</div></div>;
}

function ReportsPage({summary,report,loading,error,retry}:{summary:any;report:any;loading:boolean;error:boolean;retry:()=>void}) {
  const [range,setRange]=useState('30');
  const points=report??[];
  const visiblePoints=points.slice(-Number(range));
  const max=Math.max(1,...visiblePoints.map((point:any)=>Math.max(point.stockIn,point.stockOut)));
  const hasSimulated=visiblePoints.some((point:any)=>point.isSimulated);
  const value=summary?.inventoryValue;
  const netMovement=visiblePoints.reduce((sum:number,point:any)=>sum+point.stockIn-point.stockOut,0);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-[#73807b]">Movement report generated from persisted transaction records.</p></div><button onClick={()=>window.print()} className="rounded-lg border border-[#d9ddd3] px-3 py-2 text-xs font-bold text-[#176d61]"><Download className="mr-2 inline h-3.5 w-3.5"/>Print / save report</button></div>
    {hasSimulated&&<div className="flex items-center gap-2 rounded-lg border border-[#ead6bd] bg-[#faf0e2] px-4 py-3 text-xs text-[#8e603e]"><Activity className="h-4 w-4"/><b>SIMULATED MOVEMENT INCLUDED</b><span>At least one day in this range includes simulated transactions; daily totals may combine live and simulated records.</span></div>}
    <div className="grid gap-3 md:grid-cols-3"><Stat label="INVENTORY VALUE" value={value==null?'Not reported':formatValue(value)} note="Current API summary" icon={Gauge}/><Stat label="MOVEMENT DAYS" value={loading?'—':visiblePoints.length} note="Days in the selected range" icon={Activity}/><Stat label="NET MOVEMENT" value={loading?'—':netMovement.toLocaleString()} note="Reported units in less units out" icon={Boxes} tint="blue"/></div>
    <Panel><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8e5dc] px-5 py-4"><div><p className="font-mono text-[9px] tracking-widest text-[#89928d]">STOCK MOVEMENT</p><h3 className="mt-1 text-sm font-extrabold">Receipts and issues</h3></div><select value={range} onChange={event=>setRange(event.target.value)} className="rounded-lg border border-[#dedbd1] bg-[#f9f7f0] px-3 py-2 text-xs"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></div>
      {loading?<div className="p-6"><div className="h-48 animate-pulse rounded-lg bg-[#eeece4]"/></div>:error?<ErrorState retry={retry}/>:!visiblePoints.length?<EmptyState title="No report data available" copy="The movement endpoint has not returned records for this period."/>:<div className="p-5"><div className="flex h-64 items-end gap-1 overflow-hidden border-b border-[#e8e5dc]">{visiblePoints.map((point:any,index:number)=><div key={`${point.date}-${index}`} title={`${point.date}: in ${point.stockIn}, out ${point.stockOut}${point.isSimulated?' · includes simulated transactions':''}`} className="group relative flex h-full flex-1 items-end justify-center gap-[2px] px-px"><span className="w-[45%] rounded-t-sm bg-[#258574] opacity-85" style={{height:`${Math.max(2,point.stockIn/max*100)}%`}}/><span className="w-[45%] rounded-t-sm bg-[#dfa174] opacity-85" style={{height:`${Math.max(2,point.stockOut/max*100)}%`}}/>{point.isSimulated&&<span className="absolute left-1/2 top-1 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#bd8053]"/>}</div>)}</div><div className="mt-3 flex justify-between font-mono text-[9px] text-[#89928d]"><span>{visiblePoints[0]?.date}</span><span>{visiblePoints[visiblePoints.length-1]?.date}</span></div><div className="mt-4 flex gap-5 text-[10px] text-[#76837d]"><span><i className="mr-2 inline-block h-2 w-2 rounded-sm bg-[#258574]"/>Stock in</span><span><i className="mr-2 inline-block h-2 w-2 rounded-sm bg-[#dfa174]"/>Stock out</span>{hasSimulated&&<span><i className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-[#bd8053]"/>Day includes simulated transactions</span>}</div></div>}
    </Panel>
  </div>;
}

function OwnerDashboard({
  users,
  factories,
  warehouses,
  products,
  devices,
  alerts,
  connectionsApiBaseUrl,
  isOwner,
}: {
  users: AppUser[];
  factories: FactoryRecord[];
  warehouses: WarehouseRecord[];
  products: Product[];
  devices: IoTDevice[];
  alerts: Alert[];
  connectionsApiBaseUrl: string;
  isOwner: boolean;
}) {
  const [connectionCount, setConnectionCount] = useState<number | null>(null);
  const [connectionLoading, setConnectionLoading] = useState(false);

  useEffect(() => {
    if (!isOwner) return;
    let active = true;
    setConnectionLoading(true);
    const requestUrl = `${connectionsApiBaseUrl}/api/owner/overview`;
    fetch(requestUrl, { credentials: 'include' })
      .then(async response => {
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error ?? 'Could not load owner statistics.');
        return data;
      })
      .then(data => { if (active) setConnectionCount(Number(data?.directConnections ?? 0)); })
      .catch(() => { if (active) setConnectionCount(null); })
      .finally(() => { if (active) setConnectionLoading(false); });
    return () => { active = false; };
  }, [connectionsApiBaseUrl, isOwner]);

  if (!isOwner) {
    return <Panel className="p-8"><div className="flex items-center gap-3"><Shield className="h-5 w-5 text-[#c66b4b]" /><div><h3 className="text-sm font-extrabold">Owner access required</h3><p className="mt-1 text-xs text-[#6f7b76]">This dashboard is available only to InviDirect Super Administrators.</p></div></div></Panel>;
  }

  const roleCounts = users.reduce<Record<string, number>>((counts, user) => {
    counts[user.role] = (counts[user.role] ?? 0) + 1;
    return counts;
  }, {});
  const activeAlerts = alerts.filter(alert => alert.status === 'active').length;
  const recentUsers = [...users].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);

  const stats = [
    { label: 'REGISTERED USERS', value: users.length, note: 'Application identities currently stored', icon: Users },
    { label: 'FACTORIES', value: factories.length, note: 'Factory records in the platform', icon: Factory },
    { label: 'PRODUCTS', value: products.length, note: 'Catalog records currently available', icon: Package },
    { label: 'WAREHOUSES', value: warehouses.length, note: 'Storage locations across factories', icon: WarehouseIcon },
    { label: 'ACTIVE ALERTS', value: activeAlerts, note: 'Operational alerts requiring attention', icon: AlertTriangle },
    { label: 'DIRECT CONNECTIONS', value: connectionLoading ? '…' : connectionCount ?? '—', note: 'Customer/manufacturer enquiries', icon: Send },
  ];

  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(stat => <Stat key={stat.label} label={stat.label} value={stat.value} note={stat.note} icon={stat.icon} />)}
    </div>

    <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]">
      <Panel className="overflow-hidden">
        <PanelHead label="PLATFORM ACCESS" title="Users on InviDirect" right={<span className="rounded-full bg-[#e8eee5] px-2.5 py-1 font-mono text-[9px] text-[#176d61]">{users.length} TOTAL</span>} />
        {users.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left"><thead><tr className="bg-[#f7f5ee]">{['User','Role','Added','Status'].map(x => <th key={x} className="px-5 py-3 font-mono text-[9px] uppercase tracking-wider text-[#86918b]">{x}</th>)}</tr></thead><tbody className="divide-y divide-[#edeae2]">{recentUsers.map(user => <tr key={user.id} className="text-xs"><td className="px-5 py-3"><p className="font-bold">{user.name || 'Unnamed user'}</p><p className="mt-1 text-[10px] text-[#89938d]">{user.email || user.id}</p></td><td className="px-5 py-3"><StatusPill value={user.role}/></td><td className="px-5 py-3 font-mono text-[10px]">{new Date(user.createdAt).toLocaleDateString()}</td><td className="px-5 py-3"><span className="rounded-full bg-[#e9f1e9] px-2 py-1 font-mono text-[8px] text-[#48765f]">ACTIVE</span></td></tr>)}</tbody></table></div> : <EmptyState title="No users returned" copy="Application identities will appear here when they are provisioned." />}
        <div className="border-t border-[#e8e5dc] px-5 py-3 text-[10px] text-[#89928d]">Role totals: {Object.entries(roleCounts).map(([role, count]) => `${humanize(role)} ${count}`).join(' · ') || 'No roles recorded'}</div>
      </Panel>

      <Panel>
        <PanelHead label="OWNER CONTROLS" title="Platform health" />
        <div className="space-y-3 p-5 text-xs">
          <div className="flex items-center justify-between"><span className="text-[#697775]">Application users</span><strong>{users.length}</strong></div>
          <div className="flex items-center justify-between"><span className="text-[#697775]">Active alerts</span><strong>{activeAlerts}</strong></div>
          <div className="flex items-center justify-between"><span className="text-[#697775]">Factories</span><strong>{factories.length}</strong></div>
          <div className="flex items-center justify-between"><span className="text-[#697775]">Products</span><strong>{products.length}</strong></div>
          <div className="mt-4 rounded-lg border border-[#d8e3da] bg-[#eef4ee] p-3 text-[10px] leading-5 text-[#527067]"><strong>Owner note:</strong> user counts come directly from the application user collection; they are not inferred from inventory records.</div>
        </div>
      </Panel>
    </div>

    <Panel className="p-5">
      <PanelHead label="QUICK ADMINISTRATION" title="Manage the platform" right={<Link href="/users" className="text-[10px] font-bold text-[#176d61]">Open Users & roles →</Link>} />
      <div className="grid gap-3 pt-4 sm:grid-cols-3">
        <Link href="/users" className="rounded-lg border border-[#dedbd1] bg-[#faf8f2] p-4 hover:bg-[#f3f0e7]"><Users className="h-4 w-4 text-[#176d61]"/><p className="mt-3 text-xs font-bold">Users & roles</p><p className="mt-1 text-[10px] text-[#7b8781]">Review membership and access levels.</p></Link>
        <Link href="/audit" className="rounded-lg border border-[#dedbd1] bg-[#faf8f2] p-4 hover:bg-[#f3f0e7]"><Shield className="h-4 w-4 text-[#176d61]"/><p className="mt-3 text-xs font-bold">Audit trail</p><p className="mt-1 text-[10px] text-[#7b8781]">Review administrative activity.</p></Link>
        <Link href="/settings" className="rounded-lg border border-[#dedbd1] bg-[#faf8f2] p-4 hover:bg-[#f3f0e7]"><Settings2 className="h-4 w-4 text-[#176d61]"/><p className="mt-3 text-xs font-bold">Platform settings</p><p className="mt-1 text-[10px] text-[#7b8781]">Manage controlled workspace settings.</p></Link>
      </div>
    </Panel>
  </div>;
}

function UsersPage({users,currentUserId,loading,error,retry,canManageRoles,onRole}:{users:AppUser[];currentUserId?:string;loading:boolean;error:boolean;retry:()=>void;canManageRoles:boolean;onRole:(id:string,role:any)=>Promise<void>}) {
  const roles=['SUPER_ADMIN','MANUFACTURER','CUSTOMER','FACTORY_ADMIN','WAREHOUSE_MANAGER','INVENTORY_MANAGER','VIEWER'];
  return <Panel className="overflow-hidden"><PanelHead label="WORKSPACE ACCESS" title="People and roles"/>{loading?<SkeletonTable/>:error?<ErrorState retry={retry}/>:!users.length?<EmptyState title="No users returned" copy="Workspace access is managed through application identities provisioned by the API."/>:<div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left"><thead><tr className="bg-[#f7f5ee]">{['User','Role','Added',''].map(x=><th key={x} className="px-5 py-3 font-mono text-[9px] uppercase tracking-wider text-[#86918b]">{x}</th>)}</tr></thead><tbody className="divide-y divide-[#edeae2]">{users.map(u=><tr key={u.id} className="text-xs"><td className="px-5 py-3"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e1ece4] text-xs font-bold text-[#176d61]">{(u.name||u.email||'U').slice(0,2).toUpperCase()}</span><div><p className="font-bold">{u.name||'Unnamed user'}</p><p className="mt-1 text-[10px] text-[#89938d]">{u.email||u.id}</p></div></div></td><td className="px-5 py-3">{canManageRoles?<select value={u.role} onChange={e=>onRole(u.id,e.target.value)} className="rounded-md border border-[#dedbd1] bg-[#faf8f2] px-2 py-1.5 text-[10px] font-semibold">{roles.map(r=><option key={r} value={r}>{humanize(r)}</option>)}</select>:<StatusPill value={u.role}/>}</td><td className="px-5 py-3 font-mono text-[10px]">{new Date(u.createdAt).toLocaleDateString()}</td><td className="px-5 py-3 text-right">{u.id===currentUserId&&<span className="rounded-full bg-[#e9f1e9] px-2 py-1 font-mono text-[8px] text-[#48765f]">YOU</span>}</td></tr>)}</tbody></table></div>}<div className="border-t border-[#e8e5dc] px-5 py-3 text-[10px] text-[#89928d]">Only super administrators can change workspace roles.</div></Panel>;
}

function AuditPage({logs,loading,error,retry}:{logs:any[];loading:boolean;error:boolean;retry:()=>void}) {
  return <Panel className="overflow-hidden"><PanelHead label="IMMUTABLE EVENT HISTORY" title="Workspace audit trail"/>{loading?<SkeletonTable/>:error?<ErrorState retry={retry}/>:!logs.length?<EmptyState title="No audit events yet" copy="Actions recorded by the API will appear here in chronological order."/>:<div className="divide-y divide-[#edeae2]">{logs.map((log:any)=><div key={log.id} className="grid gap-2 px-5 py-4 md:grid-cols-[160px_1fr_190px] md:items-center"><p className="font-mono text-[9px] text-[#87918b]">{new Date(log.timestamp).toLocaleString()}</p><div><p className="text-xs font-bold">{humanize(log.action)} <span className="font-normal text-[#73807b]">· {log.resource}</span></p><p className="mt-1 font-mono text-[9px] text-[#929b95]">{log.resourceId?`Resource ${log.resourceId}`:'Resource id not provided'}</p></div><p className="text-[10px] text-[#77847e]">{log.actorName??log.userId??'System actor'}</p></div>)}</div>}</Panel>;
}

function SettingsPage({health,onDemo,demoSettings,canGenerateDemo,canToggleDemo,onToggleDemo}:{health?:string;onDemo:()=>Promise<void>;demoSettings?:{enabled:boolean};canGenerateDemo:boolean;canToggleDemo:boolean;onToggleDemo:(enabled:boolean)=>Promise<void>}) {
  const isManager=canGenerateDemo;
  const [open,setOpen]=useState('api');
  const [busy,setBusy]=useState(false);
  const [settingBusy,setSettingBusy]=useState(false);
  async function run(){setBusy(true);try{await onDemo()}finally{setBusy(false)}}
  return <div className="grid gap-5 lg:grid-cols-[1fr_330px]"><div className="space-y-4">{[
    ['api','API access','Use the documented REST endpoints from your factory system. Browser API requests use the signed-in session cookie. No bearer-token handling is required.'],
    ['marketplace','Direct Connect','Customers can browse published manufacturer products and send enquiries directly through the marketplace.'],
    ['inventory','Inventory accuracy','Record every receipt, dispatch and adjustment so stock levels and inventory recommendations stay grounded in actual activity.'],
  ].map(([id,label,copy])=><Panel key={id}><button className="flex w-full items-center justify-between px-5 py-4 text-left" onClick={()=>setOpen(open===id?'':id)}><div><p className="font-mono text-[9px] tracking-widest text-[#89928d]">INTEGRATION NOTES</p><h3 className="mt-1 text-sm font-extrabold">{label}</h3></div><ChevronDown className={`h-4 w-4 text-[#7b8983] transition-transform ${open===id?'rotate-180':''}`}/></button>{open===id&&<div className="border-t border-[#e8e5dc] px-5 py-4 text-xs leading-6 text-[#677570]"><p>{copy}</p>{id==='api'&&<div className="mt-3 flex items-center gap-2 rounded-lg bg-[#f3f2ea] px-3 py-2 font-mono text-[10px] text-[#45645b]"><span className="h-1.5 w-1.5 rounded-full bg-[#34785f]"/> SERVICE STATUS: {health?.toUpperCase()??'CHECKING'}</div>}</div>}</Panel>)}</div><Panel className="h-fit"><PanelHead label="DEMO CONTROLS" title="Seed demonstration records"/><div className="p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f8eee0] text-[#b46e45]"><Archive className="h-5 w-5"/></span><p className="mt-4 text-xs leading-5 text-[#73807b]">Ask the API to generate demo records for evaluation. Records carry simulated provenance. This action adds data; it does not clear your workspace.</p><p className="mt-3 text-xs font-bold text-[#45695d]">Generator is {demoSettings?.enabled===false?'disabled':'enabled'}.</p>{canToggleDemo&&<button disabled={settingBusy} onClick={async()=>{setSettingBusy(true);try{await onToggleDemo(demoSettings?.enabled===false)}finally{setSettingBusy(false)}}} className="mt-3 w-full rounded-lg border border-[#d7ddd4] px-4 py-2.5 text-xs font-bold text-[#176d61] disabled:opacity-50">{settingBusy?'Saving…':demoSettings?.enabled===false?'Enable generator':'Disable generator'}</button>}<button disabled={!isManager||busy||demoSettings?.enabled===false} onClick={run} className="mt-3 w-full rounded-lg bg-[#20373b] px-4 py-3 text-xs font-extrabold text-[#f7f4eb] hover:bg-[#2c4b4b] disabled:cursor-not-allowed disabled:opacity-50">{busy?'Generating…':'Generate demo data'}</button>{!isManager&&<p className="mt-2 text-[10px] text-[#a16a43]">Available to factory and workspace administrators.</p>}<p className="mt-3 font-mono text-[9px] text-[#89928d]">WRITE ACTION / API CONFIRMATION REQUIRED</p></div></Panel></div>;
}

function FormDialog({kind,busy,onClose,onSubmit,factories,warehouses,products,suppliers,devices}:{kind:string;busy:boolean;onClose:()=>void;onSubmit:(e:FormEvent<HTMLFormElement>)=>void;factories:FactoryRecord[];warehouses:WarehouseRecord[];products:Product[];suppliers:Supplier[];devices:IoTDevice[]}) {
  const map:Record<string,{title:string;fields:{name:string;label:string;type?:string;required?:boolean;options?:{value:string;label:string}[]}[]}> = {
    factory:{title:'Add factory',fields:[{name:'name',label:'Factory name',required:true},{name:'industryType',label:'Industry type',required:true},{name:'address',label:'Address'},{name:'contactEmail',label:'Contact email',type:'email'},{name:'contactPhone',label:'Contact phone'}]},
    warehouse:{title:'Add warehouse',fields:[{name:'name',label:'Warehouse name',required:true},{name:'factoryId',label:'Factory',required:true,options:factories.map(f=>({value:f.id,label:f.name}))},{name:'location',label:'Location'},{name:'capacity',label:'Capacity (units)',type:'number'},{name:'manager',label:'Manager'}]},
    product:{title:'Add product',fields:[{name:'sku',label:'SKU',required:true},{name:'name',label:'Product name',required:true},{name:'category',label:'Category',required:true},{name:'unit',label:'Unit (e.g. pieces)',required:true},{name:'description',label:'Product description',type:'textarea'},{name:'imageUrl',label:'Product photo URL',type:'url'},{name:'specifications',label:'Product specifications',type:'textarea'},{name:'warehouseId',label:'Warehouse',required:true,options:warehouses.map(w=>({value:w.id,label:w.name}))},{name:'quantity',label:'Current quantity',type:'number'},{name:'minimumStock',label:'Minimum stock',type:'number'},{name:'reorderLevel',label:'Reorder level',type:'number'},{name:'maximumStock',label:'Maximum stock',type:'number'},{name:'storageLocation',label:'Storage location'},{name:'supplierId',label:'Supplier',options:suppliers.map(s=>({value:s.id,label:s.name}))},{name:'batchNumber',label:'Batch / lot'},{name:'unitCost',label:'Unit cost',type:'number'},{name:'sellingPrice',label:'Selling price (₹ per unit)',type:'number'},
{name:'minimumOrderQuantity',label:'Minimum order quantity',type:'number',required:true},]},
    transaction:{title:'Record stock movement',fields:[{name:'productId',label:'Product',required:true,options:products.map(p=>({value:p.id,label:`${p.sku} · ${p.name}`}))},{name:'type',label:'Movement type',required:true,options:[{value:'stock_in',label:'Stock in'},{value:'stock_out',label:'Stock out'},{value:'adjustment',label:'Adjustment'},{value:'transfer',label:'Transfer'}]},{name:'quantity',label:'Quantity',type:'number',required:true},{name:'sourceWarehouseId',label:'Source warehouse',options:warehouses.map(w=>({value:w.id,label:w.name}))},{name:'targetWarehouseId',label:'Target warehouse',options:warehouses.map(w=>({value:w.id,label:w.name}))},{name:'reason',label:'Reason'}]},
    supplier:{title:'Add supplier',fields:[{name:'name',label:'Supplier name',required:true},{name:'contactPerson',label:'Contact person'},{name:'email',label:'Email',type:'email'},{name:'phone',label:'Phone'},{name:'leadTimeDays',label:'Lead time (days)',type:'number'}]},
  };
  const cfg=map[kind]??map.factory;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#132729]/55 p-4 backdrop-blur-sm" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><form onSubmit={onSubmit} className="enter max-h-[90dvh] w-full max-w-[580px] overflow-y-auto rounded-2xl border border-[#dcd8cd] bg-[#fbf9f3] shadow-2xl"><div className="sticky top-0 flex items-center justify-between border-b border-[#e6e3d9] bg-[#fbf9f3] px-6 py-5"><div><p className="font-mono text-[9px] tracking-widest text-[#86918b]">WORKSPACE RECORD</p><h2 className="mt-1 text-lg font-extrabold tracking-tight">{cfg.title}</h2></div><button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-[#efede5]"><X className="h-4 w-4"/></button></div><div className="grid gap-4 p-6 sm:grid-cols-2">{cfg.fields.map(f=><label key={f.name} className="block"><span className="mb-1.5 block text-[10px] font-bold text-[#566662]">{f.label}{f.required&&<span className="ml-1 text-[#bb6349]">*</span>}</span>{f.options?<select required={f.required} name={f.name} defaultValue="" className="w-full rounded-lg border border-[#dcdacf] bg-[#fdfbf6] px-3 py-2.5 text-xs outline-none focus:border-[#176d61]"><option value="" disabled>Select {f.label.toLowerCase()}</option>{f.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:f.type==='textarea'?<textarea required={f.required} name={f.name} rows={4} className="w-full rounded-lg border border-[#dcdacf] bg-[#fdfbf6] px-3 py-2.5 text-xs outline-none focus:border-[#176d61]"/>:<input required={f.required} name={f.name} type={f.type??'text'} min={f.type==='number'?0:undefined} step={f.type==='number'?'any':undefined} className="w-full rounded-lg border border-[#dcdacf] bg-[#fdfbf6] px-3 py-2.5 text-xs outline-none focus:border-[#176d61]"/>}</label>)}</div><div className="flex justify-end gap-2 border-t border-[#e6e3d9] bg-[#f8f6ef] px-6 py-4"><button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 text-xs font-bold text-[#687570]">Cancel</button><button disabled={busy} className="rounded-lg bg-[#176d61] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-60">{busy?'Saving…':'Save record'}</button></div></form></div>;
}


type MarketplaceProduct = {
  id: string;
  sku: string;
  name: string;
  category: string;
  description: string | null;
  imageUrl: string | null;
  specifications: string | null;
  unit: string;
  quantity: number;
  sellingPrice: number | null;
  minimumOrderQuantity: number;
  manufacturer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
  } | null;
};

type DirectConnection = {
  id: string; productId: string; productName: string; productSku: string; productImageUrl: string | null;
  productSpecifications: string | null; manufacturerFactoryId: string; manufacturerName: string;
  manufacturerEmail: string | null; manufacturerPhone: string | null; customerId: string;
  customerName: string | null; customerEmail: string | null; message: string; requestedQuantity: number | null;
  requirements: string | null; reply: string | null; status: 'open' | 'replied' | 'closed';
  createdAt: string | null; respondedAt: string | null; updatedAt: string | null;
};

async function connectionFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const requestUrl = url.startsWith('/') && apiBaseUrl ? `${apiBaseUrl}${url}` : url;
  const response = await fetch(requestUrl, { credentials: 'include', headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) }, ...init });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error ?? 'The request could not be completed.');
  return data as T;
}

function MarketplacePage({ onConnect }: { onConnect: (product: MarketplaceProduct) => void }) {
  const [products, setProducts] = useState<MarketplaceProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; setLoading(true); connectionFetch<MarketplaceProduct[]>('/api/marketplace/products').then(data => { if (active) setProducts(data); }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Could not load products.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  if (loading) return <LoadingGrid/>;
  if (error) return <ErrorState retry={() => window.location.reload()}/>;
  if (!products.length) return <EmptyState title="No products are available yet" copy="Manufacturers can publish products from the Products area and add a photo, description, and specifications."/>;
  return <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{products.map(product => <Panel key={product.id} className="overflow-hidden">
    <div className="aspect-[16/10] bg-[#ebe8de]">{product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" onError={e => { e.currentTarget.style.display='none'; }} /> : <div className="flex h-full items-center justify-center text-[#8a948f]"><ImageIcon className="h-10 w-10"/></div>}</div>
    <div className="p-5"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-[9px] tracking-widest text-[#89928d]">{product.category.toUpperCase()} · {product.sku}</p><h3 className="mt-1 text-lg font-extrabold">{product.name}</h3></div><span className="rounded-full bg-[#eaf1e9] px-2.5 py-1 font-mono text-[9px] text-[#34735a]">{product.quantity} {product.unit}</span></div>
      <p className="mt-3 text-xs leading-5 text-[#687570]">{product.description || 'Product details are available directly from the manufacturer.'}</p>
      <div className="mt-3 flex flex-wrap gap-3 text-xs">
  <div className="rounded-lg bg-[#f5f3eb] px-3 py-2">
    <p className="text-[9px] font-bold uppercase tracking-wider text-[#89928d]">
      Selling price
    </p>
    <p className="mt-1 font-extrabold">
      {product.sellingPrice != null
        ? `₹${product.sellingPrice.toLocaleString('en-IN')} / ${product.unit}`
        : 'Contact for price'}
    </p>
  </div>
  <div className="rounded-lg bg-[#f5f3eb] px-3 py-2">
    <p className="text-[9px] font-bold uppercase tracking-wider text-[#89928d]">
      Minimum order
    </p>
    <p className="mt-1 font-extrabold">
      {product.minimumOrderQuantity} {product.unit}
    </p>
  </div>
</div>
      {product.specifications && <div className="mt-4 rounded-lg bg-[#f5f3eb] p-3"><p className="font-mono text-[9px] tracking-widest text-[#89928d]">SPECIFICATIONS</p><div className="mt-2 space-y-1 text-[11px] text-[#53625e]">{product.specifications.split(/\r?\n/).filter(Boolean).slice(0,5).map((line,i)=><p key={i}>• {line}</p>)}</div></div>}
      <div className="mt-4 flex items-center gap-2 border-t border-[#ebe8df] pt-4"><Building2 className="h-4 w-4 text-[#176d61]"/><div className="min-w-0 flex-1"><p className="text-[9px] font-bold uppercase tracking-wider text-[#89928d]">Manufacturer</p><p className="truncate text-xs font-bold">{product.manufacturer?.name ?? 'Manufacturer not linked'}</p></div></div>
      <button disabled={!product.manufacturer} onClick={() => onConnect(product)} className="mt-4 w-full rounded-lg bg-[#176d61] px-4 py-3 text-xs font-extrabold text-white hover:bg-[#12584f] disabled:cursor-not-allowed disabled:opacity-40"><Send className="mr-2 inline h-3.5 w-3.5"/>Direct Connect</button>
    </div></Panel>)}</div>;
}

function ConnectDialog({ product, onClose, onSaved }: { product: MarketplaceProduct; onClose: () => void; onSaved: () => void }) {
  const [message, setMessage] = useState(`I am interested in ${product.name}. Please share pricing, availability, and delivery details.`);
  const [quantity, setQuantity] = useState('');
  const [requirements, setRequirements] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { await connectionFetch('/api/connections', { method: 'POST', body: JSON.stringify({ productId: product.id, message, requestedQuantity: quantity ? Number(quantity) : null, requirements }) }); onSaved(); } catch (e) { setError(e instanceof Error ? e.message : 'Could not send the connection request.'); } finally { setBusy(false); } }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#132729]/55 p-4 backdrop-blur-sm" onMouseDown={e => { if (e.target===e.currentTarget) onClose(); }}><form onSubmit={submit} className="max-h-[90dvh] w-full max-w-[620px] overflow-y-auto rounded-2xl border border-[#dcd8cd] bg-[#fbf9f3] shadow-2xl"><div className="flex items-center justify-between border-b border-[#e6e3d9] px-6 py-5"><div><p className="font-mono text-[9px] tracking-widest text-[#86918b]">DIRECT CONNECTION</p><h2 className="mt-1 text-lg font-extrabold">Contact {product.manufacturer?.name ?? 'manufacturer'}</h2></div><button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-[#efede5]"><X className="h-4 w-4"/></button></div><div className="space-y-4 p-6"><div className="flex gap-4 rounded-xl border border-[#e2dfd5] bg-white/50 p-3"><div className="h-16 w-20 overflow-hidden rounded-lg bg-[#ece9df]">{product.imageUrl ? <img src={product.imageUrl} alt="" className="h-full w-full object-cover"/> : <div className="flex h-full items-center justify-center"><ImageIcon className="h-5 w-5 text-[#8b948f]"/></div>}</div><div><p className="text-sm font-extrabold">{product.name}</p><p className="mt-1 font-mono text-[9px] text-[#89928d]">{product.sku} · {product.category}</p></div></div><label className="block"><span className="mb-1.5 block text-[10px] font-bold text-[#566662]">Message *</span><textarea required value={message} onChange={e=>setMessage(e.target.value)} rows={5} className="w-full rounded-lg border border-[#dcdacf] bg-[#fdfbf6] px-3 py-2.5 text-xs outline-none focus:border-[#176d61]"/></label><div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-[10px] font-bold text-[#566662]">Required quantity</span><input type="number" min="0" value={quantity} onChange={e=>setQuantity(e.target.value)} className="w-full rounded-lg border border-[#dcdacf] bg-[#fdfbf6] px-3 py-2.5 text-xs outline-none focus:border-[#176d61]"/></label><label className="block"><span className="mb-1.5 block text-[10px] font-bold text-[#566662]">Additional requirements</span><input value={requirements} onChange={e=>setRequirements(e.target.value)} placeholder="Size, grade, delivery location…" className="w-full rounded-lg border border-[#dcdacf] bg-[#fdfbf6] px-3 py-2.5 text-xs outline-none focus:border-[#176d61]"/></label></div>{error&&<p className="rounded-lg bg-[#f8e9e5] px-3 py-2 text-xs text-[#a64d43]">{error}</p>}</div><div className="flex justify-end gap-2 border-t border-[#e6e3d9] bg-[#f8f6ef] px-6 py-4"><button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 text-xs font-bold text-[#687570]">Cancel</button><button disabled={busy} className="rounded-lg bg-[#176d61] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-60"><Send className="mr-2 inline h-3.5 w-3.5"/>{busy?'Sending…':'Send direct connection'}</button></div></form></div>;
}

function ConnectionsPage({ isManufacturer }: { isManufacturer: boolean }) {
  const [rows, setRows] = useState<DirectConnection[]>([]);
  const [scope, setScope] = useState<'sent'|'received'>(isManufacturer ? 'received' : 'sent');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<DirectConnection | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function load(nextScope=scope) { setLoading(true); setError(''); try { setRows(await connectionFetch<DirectConnection[]>(`/api/connections?scope=${nextScope}`)); } catch(e) { setError(e instanceof Error ? e.message : 'Could not load connections.'); } finally { setLoading(false); } }
  useEffect(() => { void load(scope); }, [scope]);
  async function sendReply() { if (!selected || !reply.trim()) return; setBusy(true); setError(''); try { const updated=await connectionFetch<DirectConnection>(`/api/connections/${selected.id}`, {method:'PATCH', body:JSON.stringify({reply})}); setRows(rows.map(r=>r.id===updated.id?updated:r)); setSelected(updated); setReply(''); } catch(e) { setError(e instanceof Error ? e.message : 'Could not send reply.'); } finally { setBusy(false); } }
  if (loading) return <SkeletonTable/>;
  return <div className="grid gap-5 lg:grid-cols-[1fr_380px]"><Panel className="overflow-hidden"><PanelHead label={isManufacturer ? 'MANUFACTURER INBOX' : 'CUSTOMER ENQUIRIES'} title="Direct connections" right={<div className="flex gap-1 rounded-lg bg-[#f1efe7] p-1">{isManufacturer&&<button onClick={()=>setScope('received')} className={`rounded-md px-3 py-1.5 text-[10px] font-bold ${scope==='received'?'bg-white text-[#176d61] shadow-sm':'text-[#7c8782]'}`}><Inbox className="mr-1 inline h-3 w-3"/>Received</button>}<button onClick={()=>setScope('sent')} className={`rounded-md px-3 py-1.5 text-[10px] font-bold ${scope==='sent'?'bg-white text-[#176d61] shadow-sm':'text-[#7c8782]'}`}>Sent</button></div>}/>{error&&<p className="m-4 rounded-lg bg-[#f8e9e5] px-3 py-2 text-xs text-[#a64d43]">{error}</p>}{!rows.length&&!error?<EmptyState title="No direct connections yet" copy={scope==='received'?'Customer enquiries sent to your manufacturing workspace will appear here.':'Your product enquiries will appear here after you connect with a manufacturer.'}/>:<div className="divide-y divide-[#ebe8df]">{rows.map(row=><button key={row.id} onClick={()=>{setSelected(row);setReply('')}} className="block w-full p-5 text-left hover:bg-[#faf8f1]"><div className="flex items-start gap-3"><div className="h-12 w-12 overflow-hidden rounded-lg bg-[#ebe8df]">{row.productImageUrl?<img src={row.productImageUrl} alt="" className="h-full w-full object-cover"/>:<div className="flex h-full items-center justify-center"><Package className="h-5 w-5 text-[#8c9691]"/></div>}</div><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-3"><p className="truncate text-sm font-extrabold">{row.productName}</p><StatusPill value={row.status}/></div><p className="mt-1 text-[10px] text-[#7b8782]">{scope==='received'?`From ${row.customerName || row.customerEmail || 'customer'}`:`To ${row.manufacturerName}`}</p><p className="mt-2 line-clamp-2 text-xs leading-5 text-[#5f6c68]">{row.message}</p></div></div></button>)}</div>}</Panel>
    {selected?<Panel className="h-fit"><PanelHead label="CONNECTION DETAILS" title={selected.productName}/><div className="p-5"><p className="font-mono text-[9px] tracking-widest text-[#89928d]">PRODUCT</p><p className="mt-1 text-xs font-bold">{selected.productSku}</p><p className="mt-4 font-mono text-[9px] tracking-widest text-[#89928d]">MESSAGE</p><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-[#5f6c68]">{selected.message}</p>{selected.requestedQuantity!=null&&<p className="mt-3 text-xs"><b>Quantity:</b> {selected.requestedQuantity}</p>}{selected.requirements&&<p className="mt-3 text-xs"><b>Requirements:</b> {selected.requirements}</p>}{selected.reply&&<div className="mt-5 rounded-lg bg-[#eaf1e9] p-3"><p className="font-mono text-[9px] tracking-widest text-[#34735a]">MANUFACTURER REPLY</p><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-[#45645d]">{selected.reply}</p></div>}{isManufacturer&&scope==='received'&&<div className="mt-5"><label className="block"><span className="mb-1.5 block text-[10px] font-bold text-[#566662]">Reply to customer</span><textarea value={reply} onChange={e=>setReply(e.target.value)} rows={4} placeholder="Write your response…" className="w-full rounded-lg border border-[#dcdacf] bg-[#fdfbf6] px-3 py-2.5 text-xs outline-none focus:border-[#176d61]"/></label><button disabled={busy||!reply.trim()} onClick={sendReply} className="mt-3 w-full rounded-lg bg-[#176d61] px-4 py-3 text-xs font-extrabold text-white disabled:opacity-50"><Send className="mr-2 inline h-3.5 w-3.5"/>{busy?'Sending…':'Reply to customer'}</button></div>}</div></Panel>:<Panel className="h-fit"><div className="p-8 text-center"><Send className="mx-auto h-7 w-7 text-[#176d61]"/><p className="mt-3 text-sm font-extrabold">Select a connection</p><p className="mt-1 text-xs leading-5 text-[#7a8580]">Product details and the conversation will appear here.</p></div></Panel>}
  </div>;
}

function LoadingGrid(){return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({length:8},(_,i)=><div key={i} className="h-32 animate-pulse rounded-xl border border-[#e3e0d7] bg-[#eeece4]"/>)}</div>}
function SkeletonTable(){return <div className="space-y-0 p-4">{Array.from({length:5},(_,i)=><div key={i} className="flex gap-4 border-b border-[#ece9e1] py-4">{[1,2,3,4].map(n=><div key={n} className="h-3 flex-1 animate-pulse rounded bg-[#eeece4]"/> )}</div>)}</div>}
function ErrorState({retry}:{retry:()=>void}){return <div className="flex flex-col items-center px-6 py-16 text-center"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f8e9e5] text-[#ad5144]"><AlertTriangle className="h-5 w-5"/></span><h3 className="mt-4 text-sm font-extrabold">Could not load API data</h3><p className="mt-1 max-w-sm text-xs leading-5 text-[#79847e]">Check the service connection, then retry. No sample records are shown in place of server data.</p><button onClick={retry} className="mt-4 rounded-lg border border-[#d9ddd3] px-4 py-2 text-xs font-bold text-[#176d61]">Retry request</button></div>}
function EmptyState({title,copy}:{title:string;copy:string}){return <div className="flex flex-col items-center px-6 py-14 text-center"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e9f0e9] text-[#39816c]"><Boxes className="h-5 w-5"/></span><h3 className="mt-4 text-sm font-extrabold">{title}</h3><p className="mt-1 max-w-sm text-xs leading-5 text-[#79847e]">{copy}</p></div>}
function EmptyInline({text}:{text:string}){return <p className="px-5 py-8 text-center text-xs text-[#8a948f]">{text}</p>}
function SimulatedBanner(){return <div className="flex items-center gap-2 rounded-lg border border-[#ead6bd] bg-[#faf0e2] px-4 py-3 text-xs text-[#8e603e]"><Activity className="h-4 w-4"/><b>SIMULATED DATA</b><span>Some records are sample or demo data, not live inventory activity.</span></div>}
function formatValue(value:number){return new Intl.NumberFormat(undefined,{maximumFractionDigits:0}).format(value)}
function relative(value:string){const diff=Date.now()-new Date(value).getTime();if(!Number.isFinite(diff))return '—';const min=Math.floor(diff/60000);return min<1?'just now':min<60?`${min}m ago`:min<1440?`${Math.floor(min/60)}h ago`:`${Math.floor(min/1440)}d ago`}

function SignInPage() {
  const [, setPath] = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/login`, { method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,password}) });
      const data = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(data.error || 'Sign in failed.');
      setPath('/dashboard'); window.location.reload();
    } catch (e) { setError(e instanceof Error ? e.message : 'Sign in failed.'); }
    finally { setBusy(false); }
  }
  return <AuthPage title="Sign in" subtitle="Use your InviDirect account to access your workspace."><form onSubmit={submit} className="space-y-4"><label className="block"><span className="mb-1.5 block text-xs font-bold">Email</span><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" className="w-full rounded-xl border border-[#d9d7cd] bg-white px-4 py-3 text-sm outline-none focus:border-[#176d61]" /></label><label className="block"><span className="mb-1.5 block text-xs font-bold">Password</span><input type="password" required value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" className="w-full rounded-xl border border-[#d9d7cd] bg-white px-4 py-3 text-sm outline-none focus:border-[#176d61]" /></label>{error&&<p className="rounded-lg bg-[#f8e9e5] px-3 py-2 text-xs text-[#a64d43]">{error}</p>}<button disabled={busy} className="w-full rounded-xl bg-[#176d61] px-5 py-3 text-sm font-extrabold text-white disabled:opacity-60">{busy?'Signing in…':'Sign in'}</button><p className="text-center text-xs text-[#74807b]">New to InviDirect? <Link href="/sign-up" className="font-bold text-[#176d61]">Create an account</Link></p></form></AuthPage>;
}
function SignUpPage() {
  const [, setPath] = useLocation();
  const [accountType, setAccountType] = useState<'CUSTOMER'|'MANUFACTURER'>('CUSTOMER');
  const [companyName, setCompanyName] = useState('');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); setError(''); try { const response=await fetch(`${apiBaseUrl}/api/auth/register`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,password,accountType,companyName})}); const data=await response.json().catch(()=>({})); if(!response.ok) throw new Error(data.error||'Registration failed.'); setPath('/dashboard'); window.location.reload(); } catch(e){setError(e instanceof Error?e.message:'Registration failed.');} finally{setBusy(false);} }
  return <AuthPage title="Create your InviDirect account" subtitle="Choose how you will use the platform. You can complete your profile after registration."><form onSubmit={submit} className="space-y-4"><div><span className="mb-2 block text-xs font-bold">Account type</span><div className="grid grid-cols-2 gap-2"><button type="button" onClick={()=>setAccountType('CUSTOMER')} className={`rounded-xl border px-3 py-3 text-xs font-bold ${accountType==='CUSTOMER'?'border-[#176d61] bg-[#edf5ee] text-[#176d61]':'border-[#d9d7cd]'}`}>Customer</button><button type="button" onClick={()=>setAccountType('MANUFACTURER')} className={`rounded-xl border px-3 py-3 text-xs font-bold ${accountType==='MANUFACTURER'?'border-[#176d61] bg-[#edf5ee] text-[#176d61]':'border-[#d9d7cd]'}`}>Manufacturer</button></div></div>{accountType==='MANUFACTURER'&&<label className="block"><span className="mb-1.5 block text-xs font-bold">Company name</span><input required minLength={2} maxLength={160} value={companyName} onChange={e=>setCompanyName(e.target.value)} className="w-full rounded-xl border border-[#d9d7cd] bg-white px-4 py-3 text-sm outline-none focus:border-[#176d61]" /></label>}<label className="block"><span className="mb-1.5 block text-xs font-bold">Full name</span><input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)} autoComplete="name" className="w-full rounded-xl border border-[#d9d7cd] bg-white px-4 py-3 text-sm outline-none focus:border-[#176d61]" /></label><label className="block"><span className="mb-1.5 block text-xs font-bold">Email</span><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" className="w-full rounded-xl border border-[#d9d7cd] bg-white px-4 py-3 text-sm outline-none focus:border-[#176d61]" /></label><label className="block"><span className="mb-1.5 block text-xs font-bold">Password</span><input type="password" required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" className="w-full rounded-xl border border-[#d9d7cd] bg-white px-4 py-3 text-sm outline-none focus:border-[#176d61]" /><span className="mt-1 block text-[10px] text-[#7b8782]">Use at least 12 characters.</span></label>{error&&<p className="rounded-lg bg-[#f8e9e5] px-3 py-2 text-xs text-[#a64d43]">{error}</p>}<button disabled={busy} className="w-full rounded-xl bg-[#176d61] px-5 py-3 text-sm font-extrabold text-white disabled:opacity-60">{busy?'Creating account…':'Create account'}</button><p className="text-center text-xs text-[#74807b]">Already registered? <Link href="/sign-in" className="font-bold text-[#176d61]">Sign in</Link></p></form></AuthPage>;
}
function AuthPage({children,title,subtitle}:{children:ReactNode;title:string;subtitle:string}) {
  return <main className="grain flex min-h-[100dvh] flex-col bg-[#f5f2e9]"><header className="flex items-center justify-between px-6 py-5 md:px-12"><Link href="/" className="text-[#263b40]"><Brand/></Link><Link href="/" className="text-xs font-bold text-[#61716c] hover:text-[#176d61]">Back to overview</Link></header><div className="flex flex-1 items-center justify-center px-4 py-8"><div className="w-full max-w-[540px]"><div className="mb-6 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#176d61] text-[#f5f2e9]"><Boxes className="h-6 w-6"/></span><h1 className="mt-5 text-3xl font-extrabold tracking-[-.06em]">{title}</h1><p className="mt-2 text-sm text-[#74807b]">{subtitle}</p></div><div className="rounded-2xl border border-[#dedacf] bg-[#fcfaf5] p-3 shadow-[0_20px_65px_-45px_rgba(32,55,59,.38)]">{children}</div><p className="mt-5 text-center font-mono text-[9px] tracking-[.14em] text-[#8b958f]">INVIDIRECT · SECURE WORKSPACE ACCESS</p></div></div></main>;
}

function Router() {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}><Switch>
    <Route path="/" component={HomePage}/>
    <Route path="/sign-in/*?" component={SignInPage}/>
    <Route path="/sign-up/*?" component={SignUpPage}/>
    <Route path="/dashboard" component={PrivateArea}/>
    <Route path="/factories" component={PrivateArea}/>
    <Route path="/warehouses" component={PrivateArea}/>
    <Route path="/products" component={PrivateArea}/>
    <Route path="/marketplace" component={PrivateArea}/>
    <Route path="/connections" component={PrivateArea}/>
    <Route path="/transactions" component={PrivateArea}/>
    <Route path="/suppliers" component={PrivateArea}/>
    <Route path="/iot"><Redirect to="/dashboard" /></Route>
    <Route path="/sensors"><Redirect to="/dashboard" /></Route>
    <Route path="/rfid"><Redirect to="/dashboard" /></Route>
    <Route path="/alerts" component={PrivateArea}/>
    <Route path="/insights" component={PrivateArea}/>
    <Route path="/reports" component={PrivateArea}/>
    <Route path="/owner" component={PrivateArea}/>
    <Route path="/users" component={PrivateArea}/>
    <Route path="/audit" component={PrivateArea}/>
    <Route path="/settings" component={PrivateArea}/>
    <Route><NotFoundPage/></Route>
  </Switch></ErrorBoundary>;
}
function NotFoundPage(){return <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#f5f2e9] p-8 text-center"><span className="font-mono text-sm text-[#176d61]">404 / ROUTE NOT FOUND</span><h1 className="mt-3 text-3xl font-extrabold tracking-tight">This location is not in the network.</h1><Link href="/" className="mt-6 rounded-lg bg-[#176d61] px-5 py-3 text-sm font-bold text-white">Return to overview</Link></div>}
function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={basePath}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
