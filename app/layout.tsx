import './globals.css';
import './refresh.css';
import './print.css';
import './planning.css';
import PrintSupport from '../components/PrintSupport';
export const metadata={title:'بُنيان | أعمال برج العاصمة — معاذ صبري',description:'دفعات ومصروفات ومستحقات مشروعك في مكان واحد. صُنع بواسطة معاذ صبري',manifest:'/manifest.webmanifest',icons:{icon:'/favicon.svg?v=2',apple:'/icons/icon-192-v2.png'},appleWebApp:{capable:true,title:'بُنيان',statusBarStyle:'default'}};
export const viewport={width:'device-width',initialScale:1,themeColor:'#faf8f2'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl"><head><link rel="preload" href="/fonts/Cairo.woff" as="font" type="font/woff" crossOrigin="anonymous"/></head><body><div className="site-photographic-backdrop" aria-hidden="true"><img src="/images/capital-tower.webp" alt="" fetchPriority="high"/></div>{children}<PrintSupport/></body></html>}
