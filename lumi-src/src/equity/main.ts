import { EquityApp } from './app';

const app = new EquityApp(document.getElementById('app')!);
if (/^#debug$/.test(location.hash)) (window as unknown as { lumi: EquityApp }).lumi = app;
