export const releaseNotice = {
  id: 'bunyan-interface-2026-11-23',
  title: 'بُنيان بشكل أوضح وأسهل',
  intro: 'جمعنا لك أهم التغييرات في شكل الموقع، عشان تعرف الجديد من أول دخول.',
  highlights: [
    'خط عربي أوضح، وألوان هادئة تساعدك تقرأ الحسابات بسهولة.',
    'شعار موحّد في الواجهات وصفحة الدخول والتقارير، وأيقونة جديدة للبرنامج.',
    'شعار أكبر وتنسيق متناسق على الموبايل، مع الحفاظ على حساباتك وبياناتك.',
  ],
  comparisons: [
    { id: 'workspace', title: 'الخط والألوان في الواجهة الرئيسية', before: '/updates/interface-2026-11-23/workspace-before.jpg', after: '/updates/interface-2026-11-23/workspace-after.jpg', alt: 'الواجهة الرئيسية' },
    { id: 'login', title: 'صفحة دخول أبسط', before: '/updates/interface-2026-11-23/login-before.jpg', after: '/updates/interface-2026-11-23/login-after.jpg', alt: 'صفحة تسجيل الدخول' },
  ],
} as const;

export function releaseNoticeEventId(userId: string) {
  return ['release-notice', releaseNotice.id, userId].join(':');
}
