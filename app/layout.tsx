import './globals.css';
import './refresh.css';
import './print.css';
import './planning.css';
import './design.css';
import './reference.css';
import './preferences.css';
import './brand.css';
import PrintSupport from '../components/PrintSupport';
export const metadata={title:'بُنيان | أعمال برج العاصمة — معاذ صبري',description:'دفعات ومصروفات ومستحقات مشروعك في مكان واحد. صُنع بواسطة معاذ صبري',manifest:'/manifest.webmanifest',icons:{icon:'/favicon.svg?v=4',apple:'/icons/icon-192-v4.png'},appleWebApp:{capable:true,title:'بُنيان',statusBarStyle:'default'}};
export const viewport={width:'device-width',initialScale:1,themeColor:'#faf8f2'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl"><head><link rel="preload" href="/fonts/ReferenceArabic-arabic.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/></head><body>{children}<PrintSupport/></body></html>}
