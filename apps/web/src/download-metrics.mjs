import {metricsControl,metric} from './metrics.mjs';
metricsControl(document.querySelector('#usage-consent'),()=>void metric('visit'));void metric('visit');
document.querySelector('a[download]')?.addEventListener('click',()=>void metric('download'));