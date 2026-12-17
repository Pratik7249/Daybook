import './globals.css';
export const metadata={title:'Daybook — Personal workspace',description:'Private personal workspace and CRM',robots:{index:false,follow:false},manifest:'/manifest.webmanifest',icons:{icon:'/icons/daybook-192.png',apple:'/icons/daybook-apple.png'},appleWebApp:{capable:true,title:'Daybook',statusBarStyle:'default'}};
export const viewport={themeColor:[{media:'(prefers-color-scheme: light)',color:'#f4f5f7'},{media:'(prefers-color-scheme: dark)',color:'#17191e'}]};
export default function RootLayout({children}){return <html lang="en" suppressHydrationWarning><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;650;700&family=Source+Serif+4:wght@400;600&display=swap" /></head><body>{children}</body></html>}
