import Script from 'next/script';
import {markup} from './markup';
import CloudConnection from '../components/CloudConnection';
export default function Page(){return <><div id="daybook-root" dangerouslySetInnerHTML={{__html:markup}}/><Script src="/daybook.js" strategy="afterInteractive"/><Script src="/daybook-pwa.js" strategy="afterInteractive"/><CloudConnection/></>}
